import type { ConfigService } from '@nestjs/config';
import type { ApiEnvironment } from '@mensah-rentals/validation';
import { hashSessionToken } from '@mensah-rentals/auth';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SmtpOutboundEmailTransport } from '../cart-enquiries/outbound-email.transport';
import { StaffLifecycleService } from './staff-lifecycle.service';

const mock = vi.hoisted(() => ({
  $transaction: vi.fn(),
  $executeRaw: vi.fn(),
  user: {
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  },
  role: { findUnique: vi.fn() },
  staffSetup: {
    create: vi.fn(),
    findFirst: vi.fn(),
    findUnique: vi.fn(),
    update: vi.fn(),
    updateMany: vi.fn(),
  },
  staffSession: { deleteMany: vi.fn() },
  platformAuditEvent: { create: vi.fn() },
}));
vi.mock('@mensah-rentals/database', () => ({ prisma: mock }));

const role = (id: string, name: string, ...keys: string[]) => ({
  id,
  name,
  isSystem: true,
  permissions: keys.map((key) => ({ permission: { key } })),
});
const editor = role('editor', 'EDITOR', 'product.view');
const admin = role(
  'admin',
  'ADMIN',
  'user.create',
  'user.update',
  'product.view',
);
const owner = role('owner', 'SUPER_ADMIN', 'user.create', 'user.update');
const member = (id: string, assignedRole: typeof editor) => ({
  id,
  email: `${id}@example.test`,
  status: 'ACTIVE',
  roles: [{ role: assignedRole }],
});
const token = 'x'.repeat(43);
const password = 'a local example password';
const invite = {
  email: 'new@example.test',
  firstName: 'New',
  lastName: 'Staff',
  roleId: editor.id,
};
const send = vi.fn();
const config = {
  get: (key: string) =>
    ({
      NODE_ENV: 'test',
      ADMIN_ORIGIN: 'http://localhost:3001',
      STAFF_INVITATION_TTL_MINUTES: 60,
      STAFF_RECOVERY_TTL_MINUTES: 30,
    })[key],
} as unknown as ConfigService<ApiEnvironment, true>;
const service = new StaffLifecycleService(config, {
  isAvailable: () => false,
  send,
} as unknown as SmtpOutboundEmailTransport);

beforeEach(() => {
  vi.resetAllMocks();
  mock.$transaction.mockImplementation((callback) => callback(mock));
  mock.user.findUnique.mockResolvedValue(member('actor', admin));
  mock.role.findUnique.mockResolvedValue(editor);
  mock.staffSetup.create.mockResolvedValue({ id: 'setup' });
});

describe('staff lifecycle', () => {
  it('issues only a hash, does not create a user and never sends SMTP during tests', async () => {
    await expect(service.invite('actor', invite)).resolves.toEqual({
      id: 'setup',
    });
    expect(mock.staffSetup.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tokenHash: expect.stringMatching(/^[a-f0-9]{64}$/),
        }),
      }),
    );
    expect(mock.user.create).not.toHaveBeenCalled();
    expect(send).not.toHaveBeenCalled();
  });

  it('blocks duplicate identities and invitations to peer administrators', async () => {
    mock.role.findUnique.mockResolvedValueOnce(admin);
    await expect(service.invite('actor', invite)).rejects.toThrow('protected');
    mock.user.findFirst.mockResolvedValueOnce({ id: 'duplicate' });
    await expect(service.invite('actor', invite)).rejects.toThrow(
      'already exists',
    );
    expect(mock.staffSetup.create).not.toHaveBeenCalled();
  });

  it('checks active, unexpired and unused capability twice and creates the employee only on acceptance', async () => {
    const row = {
      id: 'setup',
      ...invite,
      actorUserId: 'actor',
      userId: null,
      role: editor,
    };
    mock.staffSetup.findFirst
      .mockResolvedValueOnce({ id: 'setup' })
      .mockResolvedValueOnce(row)
      .mockResolvedValueOnce(null);
    mock.user.create.mockResolvedValueOnce({ id: 'new-id' });
    await expect(service.accept({ token, password })).resolves.toBeUndefined();
    expect(mock.staffSetup.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tokenHash: hashSessionToken(token),
          acceptedAt: null,
          cancelledAt: null,
          expiresAt: { gt: expect.any(Date) },
        },
      }),
    );
    expect(mock.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          passwordHash: expect.stringMatching(/^\$argon2id\$/),
          status: 'ACTIVE',
        }),
      }),
    );
    expect(mock.staffSetup.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { acceptedAt: expect.any(Date), userId: 'new-id' },
      }),
    );
    await expect(service.accept({ token, password })).rejects.toThrow(
      'invalid or expired',
    );
    expect(mock.user.create).toHaveBeenCalledTimes(1);
  });

  it('cancels a pending invitation and protects closed or recently resent links', async () => {
    mock.staffSetup.findUnique.mockResolvedValueOnce({
      role: editor,
      email: invite.email,
      issuedAt: new Date(),
    });
    await expect(
      service.changeInvitation('actor', 'setup', 'resend'),
    ).rejects.toThrow('Wait one minute');
    mock.staffSetup.findUnique.mockResolvedValueOnce({
      role: editor,
      email: invite.email,
      issuedAt: new Date(),
    });
    await expect(
      service.changeInvitation('actor', 'setup', 'cancel'),
    ).resolves.toEqual({ id: 'setup' });
    expect(mock.staffSetup.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { cancelledAt: expect.any(Date) } }),
    );
  });

  it('blocks disabling or resetting Owner and deletes lower-role sessions on suspension', async () => {
    mock.user.findUnique
      .mockResolvedValueOnce(member('actor', admin))
      .mockResolvedValueOnce(member('owner', owner));
    await expect(service.recover('actor', 'owner')).rejects.toThrow(
      'protected',
    );
    mock.user.findUnique
      .mockResolvedValueOnce(member('actor', owner))
      .mockResolvedValueOnce(member('owner', owner));
    await expect(service.update('actor', 'owner', 'disable')).rejects.toThrow(
      'protected',
    );
    mock.user.findUnique
      .mockResolvedValueOnce(member('actor', admin))
      .mockResolvedValueOnce(member('employee', editor));
    await service.update('actor', 'employee', 'disable');
    expect(mock.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'employee' },
        data: { status: 'DISABLED', staffSessionVersion: { increment: 1 } },
      }),
    );
    expect(mock.staffSession.deleteMany).toHaveBeenCalledExactlyOnceWith({
      where: { userId: 'employee' },
    });
    expect(mock.staffSetup.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ userId: 'employee', roleId: null }),
      }),
    );
  });

  it('fences a concurrent login before revoking sessions', async () => {
    mock.user.findUnique
      .mockResolvedValueOnce(member('actor', admin))
      .mockResolvedValueOnce(member('employee', editor));
    await service.update('actor', 'employee', 'revoke-sessions');
    expect(mock.user.update).toHaveBeenCalledExactlyOnceWith({
      where: { id: 'employee' },
      select: { id: true },
      data: { staffSessionVersion: { increment: 1 } },
    });
    expect(mock.user.update.mock.invocationCallOrder[0]).toBeLessThan(
      mock.staffSession.deleteMany.mock.invocationCallOrder[0] ?? -1,
    );
  });

  it('updates the password and generation during recovery and removes the employee’s sessions', async () => {
    const employee = member('employee', editor);
    mock.user.findUnique
      .mockResolvedValueOnce(member('actor', admin))
      .mockResolvedValueOnce(employee);
    mock.staffSetup.findFirst
      .mockResolvedValueOnce({ id: 'recovery' })
      .mockResolvedValueOnce({
        id: 'recovery',
        actorUserId: 'actor',
        role: null,
        userId: employee.id,
        email: employee.email,
      });
    await service.accept({ token, password });
    expect(mock.user.update).toHaveBeenCalledExactlyOnceWith({
      where: { id: employee.id },
      select: { id: true },
      data: {
        passwordHash: expect.stringMatching(/^\$argon2id\$/),
        staffSessionVersion: { increment: 1 },
      },
    });
    expect(mock.staffSession.deleteMany).toHaveBeenCalledExactlyOnceWith({
      where: { userId: employee.id },
    });
    expect(mock.user.create).not.toHaveBeenCalled();
  });
});
