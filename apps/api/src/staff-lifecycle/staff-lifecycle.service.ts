import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createSessionToken,
  hashPassword,
  hashSessionToken,
} from '@mensah-rentals/auth';
import { prisma, type Prisma } from '@mensah-rentals/database';
import type { ApiEnvironment } from '@mensah-rentals/validation';
import { SmtpOutboundEmailTransport } from '../cart-enquiries/outbound-email.transport';

const lockKey = 2_026_071_804;
const roleSelect = {
  id: true,
  name: true,
  isSystem: true,
  permissions: { select: { permission: { select: { key: true } } } },
} as const;
const staffSelect = {
  id: true,
  email: true,
  status: true,
  roles: { select: { role: { select: roleSelect } } },
} as const;
type Role = Prisma.RoleGetPayload<{ select: typeof roleSelect }>;
type Staff = Prisma.UserGetPayload<{ select: typeof staffSelect }>;
type Profile = { firstName: string; lastName: string };
type Delivery = {
  id: string;
  recipient: string;
  token: string;
  recovery: boolean;
};
const roleKeys = (role: Role) =>
  role.permissions.map(({ permission }) => permission.key);
const hasRole = (staff: Staff, name: string) =>
  staff.roles.some(({ role }) => role.isSystem && role.name === name);
const isSensitive = (key: string) =>
  /^(role\.|user\.|audit_log\.|backup\.|observability\.|feature_settings\.)/.test(
    key,
  ) || key === 'inventory.export';

function guardRole(actor: Staff, role: Role) {
  if (
    role.isSystem &&
    (role.name === 'SUPER_ADMIN' ||
      (role.name === 'ADMIN' && !hasRole(actor, 'SUPER_ADMIN')))
  )
    throw new ForbiddenException('This role is protected');
  if (hasRole(actor, 'SUPER_ADMIN')) return;
  const keys = new Set(
    actor.roles.flatMap(({ role: ownRole }) => roleKeys(ownRole)),
  );
  if (roleKeys(role).some((key) => !keys.has(key) || isSensitive(key)))
    throw new ForbiddenException('This role is protected');
}

function guardTarget(actor: Staff, target: Staff) {
  if (actor.id === target.id || hasRole(target, 'SUPER_ADMIN'))
    throw new ForbiddenException('This account is protected');
  for (const { role } of target.roles) guardRole(actor, role);
}

async function readStaff(tx: Prisma.TransactionClient, id: string) {
  const staff = await tx.user.findUnique({
    where: { id },
    select: staffSelect,
  });
  if (!staff) throw new NotFoundException('Staff member not found');
  return staff;
}

async function readManager(
  tx: Prisma.TransactionClient,
  id: string,
  permission: string,
) {
  const actor = await readStaff(tx, id);
  if (
    actor.status !== 'ACTIVE' ||
    (!hasRole(actor, 'ADMIN') && !hasRole(actor, 'SUPER_ADMIN')) ||
    !actor.roles.some(({ role }) => roleKeys(role).includes(permission))
  )
    throw new ForbiddenException('Staff management permission required');
  return actor;
}

function audit(
  tx: Prisma.TransactionClient,
  actorUserId: string,
  action: string,
  summary: string,
  entityId: string,
  entityType = 'User',
) {
  return tx.platformAuditEvent.create({
    data: {
      actorUserId,
      domain: 'RBAC',
      action,
      summary,
      entityId,
      entityType,
    },
    select: { id: true },
  });
}

function locked<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${lockKey})`;
    return operation(tx);
  });
}

@Injectable()
export class StaffLifecycleService {
  constructor(
    @Inject(ConfigService)
    private readonly config: ConfigService<ApiEnvironment, true>,
    @Inject(SmtpOutboundEmailTransport)
    private readonly mail: SmtpOutboundEmailTransport,
  ) {}

  private devMode() {
    const url = new URL(this.config.get('ADMIN_ORIGIN', { infer: true }));
    return (
      this.config.get('NODE_ENV', { infer: true }) === 'development' &&
      this.config.get('PLATFORM_ENVIRONMENT', { infer: true }) === 'LOCAL' &&
      ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) &&
      !this.mail.isAvailable()
    );
  }

  private checkDelivery() {
    if (
      this.config.get('NODE_ENV', { infer: true }) === 'test' ||
      this.devMode()
    )
      return;
    if (!this.mail.isAvailable())
      throw new ServiceUnavailableException(
        'Staff setup email delivery is not configured',
      );
    if (
      new URL(this.config.get('ADMIN_ORIGIN', { infer: true })).protocol !==
      'https:'
    )
      throw new ServiceUnavailableException(
        'Staff setup email requires an HTTPS Admin origin',
      );
  }

  private async deliver(delivery: Delivery) {
    const url = new URL(
      '/staff-setup',
      this.config.get('ADMIN_ORIGIN', { infer: true }),
    );
    url.hash = new URLSearchParams({ token: delivery.token }).toString();
    if (this.config.get('NODE_ENV', { infer: true }) === 'test')
      return { id: delivery.id };
    if (this.devMode())
      return { id: delivery.id, developmentSetupUrl: url.toString() };
    try {
      await this.mail.send({
        recipient: delivery.recipient,
        subject: delivery.recovery
          ? 'Mensah Rentals staff password setup'
          : 'Your Mensah Rentals staff invitation',
        textBody: `Use this private single-use link to set your staff password: ${url}\nIf you were not expecting this message, contact your administrator.`,
      });
    } catch {
      throw new ServiceUnavailableException(
        'Could not send the staff setup email. An administrator can resend or reissue it.',
      );
    }
    return { id: delivery.id };
  }

  private expiry(recovery = false) {
    const configured = this.config.get(
      recovery ? 'STAFF_RECOVERY_TTL_MINUTES' : 'STAFF_INVITATION_TTL_MINUTES',
      { infer: true },
    );
    return new Date(Date.now() + configured * 60_000);
  }

  async invite(
    actorId: string,
    input: Profile & { email: string; roleId: string },
  ) {
    const { rawToken, tokenHash } = createSessionToken();
    const setup = await locked(async (tx) => {
      const actor = await readManager(tx, actorId, 'user.create');
      const role = await tx.role.findUnique({
        where: { id: input.roleId },
        select: roleSelect,
      });
      if (!role) throw new NotFoundException('Role not found');
      guardRole(actor, role);
      this.checkDelivery();
      const [existing, pending] = await Promise.all([
        tx.user.findFirst({
          where: { email: { equals: input.email, mode: 'insensitive' } },
          select: { id: true },
        }),
        tx.staffSetup.findFirst({
          where: {
            email: input.email,
            roleId: { not: null },
            acceptedAt: null,
            cancelledAt: null,
            expiresAt: { gt: new Date() },
          },
          select: { id: true },
        }),
      ]);
      if (existing || pending)
        throw new ConflictException(
          'An account or pending invitation already exists',
        );
      const row = await tx.staffSetup.create({
        data: {
          ...input,
          actorUserId: actorId,
          expiresAt: this.expiry(),
          tokenHash,
        },
        select: { id: true },
      });
      await audit(
        tx,
        actorId,
        'STAFF_INVITATION_ISSUED',
        'Staff invitation issued.',
        row.id,
        'StaffSetup',
      );
      return row;
    });
    return this.deliver({
      id: setup.id,
      recipient: input.email,
      token: rawToken,
      recovery: false,
    });
  }

  async invitations(actorId: string) {
    return prisma.$transaction(async (tx) => {
      const actor = await readManager(tx, actorId, 'user.view');
      const inviteRoles = await tx.role.findMany({ select: roleSelect });
      const visibleIds = inviteRoles
        .filter((role) => {
          try {
            guardRole(actor, role);
            return true;
          } catch {
            return false;
          }
        })
        .map(({ id }) => id);
      const items = await tx.staffSetup.findMany({
        where: { roleId: { in: visibleIds } },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          roleId: true,
          expiresAt: true,
          createdAt: true,
          cancelledAt: true,
          acceptedAt: true,
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 100,
      });
      return {
        items: items.map(({ cancelledAt, acceptedAt, ...row }) => ({
          ...row,
          status: cancelledAt
            ? 'CANCELLED'
            : acceptedAt
              ? 'ACCEPTED'
              : row.expiresAt <= new Date()
                ? 'EXPIRED'
                : 'PENDING',
        })),
      };
    });
  }

  async changeInvitation(
    actorId: string,
    id: string,
    action: 'resend' | 'cancel',
  ) {
    const { rawToken, tokenHash } = createSessionToken();
    const row = await locked(async (tx) => {
      const actor = await readManager(tx, actorId, 'user.create');
      const setup = await tx.staffSetup.findUnique({
        where: { id },
        select: {
          email: true,
          acceptedAt: true,
          cancelledAt: true,
          issuedAt: true,
          role: { select: roleSelect },
        },
      });
      if (!setup?.role) throw new NotFoundException('Invitation not found');
      guardRole(actor, setup.role);
      if (setup.acceptedAt || setup.cancelledAt)
        throw new ConflictException('Invitation is already closed');
      if (action === 'resend') {
        this.checkDelivery();
        if (setup.issuedAt.getTime() + 60_000 > Date.now())
          throw new HttpException('Wait one minute before resending', 429);
        if (
          await tx.user.findFirst({
            where: { email: { equals: setup.email, mode: 'insensitive' } },
            select: { id: true },
          })
        )
          throw new ConflictException('An account already exists');
        if (
          await tx.staffSetup.findFirst({
            where: {
              id: { not: id },
              email: setup.email,
              roleId: { not: null },
              acceptedAt: null,
              cancelledAt: null,
              expiresAt: { gt: new Date() },
            },
            select: { id: true },
          })
        )
          throw new ConflictException('A newer invitation is pending');
      }
      await tx.staffSetup.update({
        where: { id },
        data:
          action === 'cancel'
            ? { cancelledAt: new Date() }
            : {
                actorUserId: actorId,
                tokenHash,
                expiresAt: this.expiry(),
                issuedAt: new Date(),
              },
      });
      await audit(
        tx,
        actorId,
        action === 'cancel'
          ? 'STAFF_INVITATION_CANCELLED'
          : 'STAFF_INVITATION_RESENT',
        action === 'cancel'
          ? 'Staff invitation cancelled.'
          : 'Staff invitation reissued.',
        id,
        'StaffSetup',
      );
      return setup;
    });
    return action === 'cancel'
      ? { id }
      : this.deliver({
          id,
          recipient: row.email,
          token: rawToken,
          recovery: false,
        });
  }

  async recover(actorId: string, id: string) {
    const { rawToken, tokenHash } = createSessionToken();
    const setup = await locked(async (tx) => {
      const actor = await readManager(tx, actorId, 'user.update');
      const target = await readStaff(tx, id);
      guardTarget(actor, target);
      this.checkDelivery();
      if (target.status !== 'ACTIVE')
        throw new ConflictException('Account must be active for recovery');
      if (
        await tx.staffSetup.findFirst({
          where: {
            roleId: null,
            userId: id,
            issuedAt: { gt: new Date(Date.now() - 60_000) },
          },
          select: { id: true },
        })
      )
        throw new HttpException(
          'Wait one minute before reissuing recovery',
          429,
        );
      await tx.staffSetup.updateMany({
        where: {
          roleId: null,
          userId: id,
          acceptedAt: null,
          cancelledAt: null,
        },
        data: { cancelledAt: new Date() },
      });
      const row = await tx.staffSetup.create({
        data: {
          userId: id,
          actorUserId: actorId,
          email: target.email,
          expiresAt: this.expiry(true),
          tokenHash,
        },
        select: { id: true, email: true },
      });
      await audit(
        tx,
        actorId,
        'STAFF_RECOVERY_ISSUED',
        'Staff password recovery issued.',
        id,
      );
      return row;
    });
    return this.deliver({
      id: setup.id,
      recipient: setup.email,
      token: rawToken,
      recovery: true,
    });
  }

  async accept(input: { token: string; password: string }) {
    const tokenHash = hashSessionToken(input.token);
    const unavailable = () =>
      new BadRequestException('This staff setup link is invalid or expired');
    const available = {
      tokenHash,
      acceptedAt: null,
      cancelledAt: null,
      expiresAt: { gt: new Date() },
    };
    if (
      !(await prisma.staffSetup.findFirst({
        where: available,
        select: { id: true },
      }))
    )
      throw unavailable();
    const passwordHash = await hashPassword(input.password);
    await locked(async (tx) => {
      const row = await tx.staffSetup.findFirst({
        where: { ...available, expiresAt: { gt: new Date() } },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          actorUserId: true,
          userId: true,
          role: { select: roleSelect },
        },
      });
      if (!row) throw unavailable();
      let actor: Staff;
      let target: Staff | null = null;
      try {
        actor = await readManager(
          tx,
          row.actorUserId,
          row.role ? 'user.create' : 'user.update',
        );
        if (row.role) guardRole(actor, row.role);
        else if (row.userId) {
          target = await readStaff(tx, row.userId);
          guardTarget(actor, target);
          if (target.status !== 'ACTIVE' || target.email !== row.email)
            throw unavailable();
        }
      } catch (error) {
        if (error instanceof HttpException) throw unavailable();
        throw error;
      }
      const acceptedAt = new Date();
      if (row.role && row.firstName && row.lastName) {
        if (
          await tx.user.findFirst({
            where: { email: { equals: row.email, mode: 'insensitive' } },
            select: { id: true },
          })
        )
          throw unavailable();
        const user = await tx.user.create({
          data: {
            email: row.email,
            firstName: row.firstName,
            lastName: row.lastName,
            passwordHash,
            status: 'ACTIVE',
            roles: { create: { roleId: row.role.id, assignedById: actor.id } },
          },
          select: { id: true },
        });
        await tx.staffSetup.update({
          where: { id: row.id },
          data: { acceptedAt, userId: user.id },
        });
        await audit(
          tx,
          actor.id,
          'STAFF_INVITATION_ACCEPTED',
          'Staff member accepted the invitation and set their password.',
          user.id,
        );
      } else if (target) {
        await tx.user.update({
          where: { id: target.id },
          data: { passwordHash, staffSessionVersion: { increment: 1 } },
          select: { id: true },
        });
        await tx.staffSession.deleteMany({ where: { userId: target.id } });
        await tx.staffSetup.update({
          where: { id: row.id },
          data: { acceptedAt },
        });
        await audit(
          tx,
          target.id,
          'STAFF_RECOVERY_COMPLETED',
          'Staff member set a new password; sessions revoked.',
          target.id,
        );
      } else throw unavailable();
    });
  }

  async update(
    actorId: string,
    id: string,
    action: 'profile' | 'disable' | 'reactivate' | 'revoke-sessions',
    profile?: Profile,
  ) {
    return locked(async (tx) => {
      const actor = await readManager(tx, actorId, 'user.update');
      const target = await readStaff(tx, id);
      guardTarget(actor, target);
      if (action === 'profile') {
        if (!profile) throw new BadRequestException('Profile fields required');
        await tx.user.update({
          where: { id },
          data: profile,
          select: { id: true },
        });
      } else {
        const status =
          action === 'disable'
            ? 'DISABLED'
            : action === 'reactivate'
              ? 'ACTIVE'
              : undefined;
        if (status && target.status === status) return { id };
        await tx.user.update({
          where: { id },
          data: {
            ...(status ? { status } : {}),
            staffSessionVersion: { increment: 1 },
          },
          select: { id: true },
        });
        await tx.staffSession.deleteMany({ where: { userId: id } });
      }
      if (action === 'disable' || action === 'reactivate')
        await tx.staffSetup.updateMany({
          where: {
            roleId: null,
            userId: id,
            acceptedAt: null,
            cancelledAt: null,
          },
          data: { cancelledAt: new Date() },
        });
      const events = {
        profile: ['STAFF_PROFILE_UPDATED', 'Staff profile updated.'],
        disable: [
          'STAFF_DISABLED',
          'Staff account disabled and sessions revoked.',
        ],
        reactivate: ['STAFF_REACTIVATED', 'Staff account reactivated.'],
        'revoke-sessions': [
          'STAFF_SESSIONS_REVOKED',
          'Staff sessions revoked.',
        ],
      } as const;
      const [event, summary] = events[action];
      await audit(tx, actorId, event, summary, id);
      return { id };
    });
  }

  async activity(actorId: string, id: string) {
    return prisma.$transaction(async (tx) => {
      const actor = await readManager(tx, actorId, 'user.view');
      const target = await readStaff(tx, id);
      if (actor.id !== target.id && !hasRole(actor, 'SUPER_ADMIN'))
        guardTarget(actor, target);
      const items = await tx.platformAuditEvent.findMany({
        where: { entityId: id, entityType: 'User', domain: 'RBAC' },
        select: {
          id: true,
          action: true,
          summary: true,
          occurredAt: true,
          actorUserId: true,
        },
        orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
        take: 100,
      });
      return { items };
    });
  }
}
