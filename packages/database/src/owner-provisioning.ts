import {
  ALL_PERMISSION_KEYS,
  SUPER_ADMIN_ROLE_NAME,
} from '@mensah-rentals/rbac';
import { UserStatus, type PrismaClient } from '@prisma/client';

export class OwnerProvisioningError extends Error {}

export async function provisionExistingOwner(
  prisma: PrismaClient,
  email: string,
  mode: 'verify' | 'apply',
) {
  return prisma.$transaction(async (transaction) => {
    await transaction.$executeRaw`SELECT pg_advisory_xact_lock(${2_026_071_804})`;
    const matches = await transaction.user.findMany({
      where: { email: { equals: email, mode: 'insensitive' } },
      select: { id: true, status: true },
      take: 2,
    });
    const user = matches[0];
    if (matches.length !== 1 || user?.status !== UserStatus.ACTIVE)
      throw new OwnerProvisioningError(
        'Expected exactly one existing active Owner account. No account was created or changed.',
      );

    const role = await transaction.role.findUnique({
      where: { name: SUPER_ADMIN_ROLE_NAME },
      select: {
        id: true,
        isSystem: true,
        permissions: { select: { permission: { select: { key: true } } } },
      },
    });
    const keys = new Set(
      role?.permissions.map(({ permission }) => permission.key),
    );
    if (!role?.isSystem || !ALL_PERMISSION_KEYS.every((key) => keys.has(key)))
      throw new OwnerProvisioningError(
        'The system SUPER_ADMIN role is missing or incomplete. Review and apply the RBAC seed separately.',
      );

    const assignment = { roleId: role.id, userId: user.id };
    const existing = await transaction.userRole.findUnique({
      where: { userId_roleId: assignment },
      select: { roleId: true },
    });
    const otherPrivileged = await transaction.user.findMany({
      where: {
        id: { not: user.id },
        roles: {
          some: {
            role: {
              OR: [
                {
                  isSystem: true,
                  name: { in: [SUPER_ADMIN_ROLE_NAME, 'ADMIN'] },
                },
                {
                  permissions: {
                    some: {
                      permission: {
                        key: {
                          in: [
                            'role.super_admin.manage',
                            'role.manage_permissions',
                            'user.role.manage',
                          ],
                        },
                      },
                    },
                  },
                },
              ],
            },
          },
        },
      },
      select: { id: true, status: true },
      orderBy: { id: 'asc' },
    });

    if (mode === 'apply' && !existing) {
      await transaction.userRole.create({ data: assignment });
      await transaction.platformAuditEvent.create({
        data: {
          action: 'OWNER_ROLE_PROVISIONED',
          domain: 'RBAC',
          entityId: user.id,
          entityType: 'User',
          summary: 'Owner role assigned by an environment operator.',
        },
      });
    }

    return {
      assigned: mode === 'apply' && !existing,
      otherPrivileged,
      userId: user.id,
      verified: Boolean(existing) || mode === 'apply',
    };
  });
}
