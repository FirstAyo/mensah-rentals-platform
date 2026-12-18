import { ALL_PERMISSION_KEYS } from '@mensah-rentals/rbac';
import { type PrismaClient } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';

import { provisionExistingOwner } from './owner-provisioning';

function harness() {
  let assigned = false;
  const transaction = {
    $executeRaw: vi.fn(),
    user: {
      findMany: vi
        .fn()
        .mockResolvedValueOnce([{ id: 'owner-id', status: 'ACTIVE' }])
        .mockResolvedValueOnce([{ id: 'other-id', status: 'ACTIVE' }])
        .mockResolvedValue([{ id: 'owner-id', status: 'ACTIVE' }]),
    },
    role: {
      findUnique: vi.fn().mockResolvedValue({
        id: 'owner-role',
        isSystem: true,
        permissions: ALL_PERMISSION_KEYS.map((key) => ({
          permission: { key },
        })),
      }),
    },
    userRole: {
      findUnique: vi.fn(async () =>
        assigned ? { roleId: 'owner-role' } : null,
      ),
      create: vi.fn(async () => {
        assigned = true;
      }),
    },
    platformAuditEvent: { create: vi.fn() },
  };
  const prisma = {
    $transaction: (callback: (tx: typeof transaction) => unknown) =>
      callback(transaction),
  } as unknown as PrismaClient;
  return { prisma, transaction };
}

describe('existing Owner operator command', () => {
  it('verifies without writing and reports other privileged users', async () => {
    const { prisma, transaction } = harness();
    const result = await provisionExistingOwner(
      prisma,
      'owner@example.test',
      'verify',
    );
    expect(result.verified).toBe(false);
    expect(result.otherPrivileged).toEqual([
      { id: 'other-id', status: 'ACTIVE' },
    ]);
    expect(transaction.userRole.create).not.toHaveBeenCalled();
    expect(transaction.platformAuditEvent.create).not.toHaveBeenCalled();
  });

  it('applies once and does not duplicate the role or audit event', async () => {
    const { prisma, transaction } = harness();
    expect(
      (await provisionExistingOwner(prisma, 'owner@example.test', 'apply'))
        .assigned,
    ).toBe(true);
    expect(
      (await provisionExistingOwner(prisma, 'owner@example.test', 'apply'))
        .assigned,
    ).toBe(false);
    expect(transaction.userRole.create).toHaveBeenCalledExactlyOnceWith({
      data: { roleId: 'owner-role', userId: 'owner-id' },
    });
    expect(transaction.platformAuditEvent.create).toHaveBeenCalledTimes(1);
  });

  it.each(
    [
      [],
      [{ id: 'a', status: 'DISABLED' }],
      [
        { id: 'a', status: 'ACTIVE' },
        { id: 'b', status: 'ACTIVE' },
      ],
    ].map((rows) => ({ rows })),
  )('fails closed without a unique active match: $rows', async ({ rows }) => {
    const { prisma, transaction } = harness();
    transaction.user.findMany.mockReset().mockResolvedValue(rows);
    await expect(
      provisionExistingOwner(prisma, 'owner@example.test', 'apply'),
    ).rejects.toThrow('exactly one');
    expect(transaction.userRole.create).not.toHaveBeenCalled();
  });
});
