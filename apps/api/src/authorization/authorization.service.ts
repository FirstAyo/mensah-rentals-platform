import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserStatus, type Prisma } from '@mensah-rentals/database';
import {
  staffRoleDisplayName,
  SUPER_ADMIN_ROLE_NAME,
  SYSTEM_ROLES,
} from '@mensah-rentals/rbac';
import type {
  PermissionResponse,
  RoleDetailResponse,
  RoleResponse,
  StaffRoleSummary,
} from '@mensah-rentals/types';

import { AuthorizationRepository } from './authorization.repository';

const RBAC_MUTATION_LOCK_ID = 2_026_071_804;

type RolePolicyRecord = {
  isSystem: boolean;
  name: string;
  permissions: ReadonlyArray<{ permission: { key: string } }>;
};

function isProtectedStaffPermission(key: string): boolean {
  return (
    /^(role\.|user\.|audit_log\.|backup\.|observability\.|feature_settings\.)/.test(
      key,
    ) || key === 'inventory.export'
  );
}

function requireManageableRoles(
  actor: { isAdmin: boolean; isOwner: boolean; keys: ReadonlySet<string> },
  actorId: string,
  userId: string,
  roles: readonly RolePolicyRecord[],
): void {
  if (actor.isOwner) return;
  if (
    !actor.isAdmin ||
    actorId === userId ||
    roles.some(
      (role) =>
        (role.isSystem &&
          ['ADMIN', SUPER_ADMIN_ROLE_NAME].includes(role.name)) ||
        role.permissions.some(
          ({ permission }) =>
            isProtectedStaffPermission(permission.key) ||
            !actor.keys.has(permission.key),
        ),
    )
  )
    throw new ForbiddenException('This staff role assignment is protected');
}

function mapPermission(permission: {
  createdAt: Date;
  description: string;
  id: string;
  key: string;
}): PermissionResponse {
  return { ...permission, createdAt: permission.createdAt.toISOString() };
}

@Injectable()
export class AuthorizationService {
  constructor(private readonly repository: AuthorizationRepository) {}

  async listRoles(): Promise<RoleResponse[]> {
    const roles = await this.repository.prisma.role.findMany({
      include: { _count: { select: { permissions: true, users: true } } },
      orderBy: { name: 'asc' },
    });
    return roles.map((role) => ({
      createdAt: role.createdAt.toISOString(),
      description: role.description,
      displayName: staffRoleDisplayName(role.name, role.displayName),
      id: role.id,
      isSystem: role.isSystem,
      name: role.name,
      permissionCount: role._count.permissions,
      assignedUserCount: role._count.users,
      updatedAt: role.updatedAt.toISOString(),
    }));
  }

  async listPermissions(): Promise<PermissionResponse[]> {
    return (
      await this.repository.prisma.permission.findMany({
        orderBy: { key: 'asc' },
      })
    ).map(mapPermission);
  }

  async createCustomRole(
    actorId: string,
    input: { name: string; displayName: string; description?: string },
  ) {
    const id = await this.repository.prisma.$transaction(
      async (transaction) => {
        await transaction.$executeRaw`SELECT pg_advisory_xact_lock(${RBAC_MUTATION_LOCK_ID})`;
        const actor = await this.requireActorPermissions(transaction, actorId, [
          'role.create',
        ]);
        if (!actor.isOwner)
          throw new ForbiddenException('Only an Owner can create custom roles');
        if (
          ['OWNER', ...SYSTEM_ROLES.map(({ name }) => name), 'STAFF'].includes(
            input.name,
          ) ||
          /^(owner|super[\s_-]*admin|admin|editor|staff|sales[\s_-]*person)$/i.test(
            input.displayName,
          )
        )
          throw new ConflictException('This role name is reserved');
        const existing = await transaction.role.findUnique({
          where: { name: input.name },
        });
        if (existing)
          throw new ConflictException('A role with this name already exists');
        const role = await transaction.role.create({
          data: { ...input, isSystem: false },
          select: { id: true },
        });
        await transaction.platformAuditEvent.create({
          data: {
            actorUserId: actorId,
            domain: 'RBAC',
            action: 'CUSTOM_ROLE_CREATED',
            entityType: 'Role',
            entityId: role.id,
            summary: 'Custom role created.',
          },
        });
        return role.id;
      },
    );
    return this.getRole(id);
  }

  async getRole(roleId: string): Promise<RoleDetailResponse> {
    const role = await this.repository.prisma.role.findUnique({
      include: {
        _count: { select: { users: true } },
        permissions: {
          include: { permission: true },
          orderBy: { permission: { key: 'asc' } },
        },
      },
      where: { id: roleId },
    });
    if (!role) throw new NotFoundException('Role not found');
    return {
      createdAt: role.createdAt.toISOString(),
      description: role.description,
      displayName: staffRoleDisplayName(role.name, role.displayName),
      id: role.id,
      isSystem: role.isSystem,
      name: role.name,
      permissionCount: role.permissions.length,
      assignedUserCount: role._count.users,
      permissions: role.permissions.map(({ permission }) =>
        mapPermission(permission),
      ),
      updatedAt: role.updatedAt.toISOString(),
    };
  }

  async replaceRolePermissions(
    actorId: string,
    roleId: string,
    permissionIds: string[],
  ): Promise<RoleDetailResponse> {
    await this.repository.prisma.$transaction(async (transaction) => {
      await transaction.$executeRaw`SELECT pg_advisory_xact_lock(${RBAC_MUTATION_LOCK_ID})`;
      const actor = await this.requireActorPermissions(transaction, actorId, [
        'role.manage_permissions',
      ]);
      const role = await transaction.role.findUnique({ where: { id: roleId } });
      if (!role) throw new NotFoundException('Role not found');
      if (!actor.isOwner)
        throw new ForbiddenException('Only an Owner can edit custom roles');
      if (role.isSystem)
        throw new ConflictException('System role permissions are protected');
      const permissions = await transaction.permission.findMany({
        where: { id: { in: permissionIds } },
      });
      if (permissions.length !== permissionIds.length)
        throw new NotFoundException('One or more permissions were not found');
      const requestedKeys = permissions.map(({ key }) => key);
      if (requestedKeys.some(isProtectedStaffPermission))
        throw new ForbiddenException(
          'Protected permissions cannot be granted to custom roles',
        );
      if (requestedKeys.some((key) => !actor.keys.has(key)))
        throw new ForbiddenException(
          'Cannot grant permissions you do not hold',
        );
      await transaction.rolePermission.deleteMany({ where: { roleId } });
      await transaction.rolePermission.createMany({
        data: permissionIds.map((permissionId) => ({ permissionId, roleId })),
      });
      await transaction.platformAuditEvent.create({
        data: {
          actorUserId: actorId,
          domain: 'RBAC',
          action: 'ROLE_PERMISSIONS_REPLACED',
          entityType: 'Role',
          entityId: roleId,
          summary: 'Custom role permissions replaced.',
          metadata: { permissionKeys: requestedKeys.sort() },
        },
      });
    });
    return this.getRole(roleId);
  }

  async replaceUserRoles(
    actorId: string,
    userId: string,
    roleIds: string[],
  ): Promise<{ roles: StaffRoleSummary[]; userId: string }> {
    await this.repository.prisma.$transaction(async (transaction) => {
      await transaction.$executeRaw`SELECT pg_advisory_xact_lock(${RBAC_MUTATION_LOCK_ID})`;
      const actor = await this.requireActorPermissions(transaction, actorId, [
        'user.role.manage',
      ]);
      const target = await transaction.user.findUnique({
        include: {
          roles: {
            include: {
              role: {
                include: { permissions: { include: { permission: true } } },
              },
            },
          },
        },
        where: { id: userId },
      });
      if (!target) throw new NotFoundException('Staff user not found');
      const roles = await transaction.role.findMany({
        include: { permissions: { include: { permission: true } } },
        where: { id: { in: roleIds } },
      });
      if (roles.length !== roleIds.length)
        throw new NotFoundException('One or more roles were not found');
      if (
        roles.length > 1 &&
        roles.some((role) => role.isSystem && role.name === 'STAFF')
      )
        throw new ForbiddenException(
          'Warehouse Staff cannot be combined with other roles',
        );
      requireManageableRoles(actor, actorId, userId, [
        ...target.roles.map(({ role }) => role),
        ...roles,
      ]);
      const changesSuper =
        target.roles.some(({ role }) => role.name === SUPER_ADMIN_ROLE_NAME) !==
        roles.some(({ name }) => name === SUPER_ADMIN_ROLE_NAME);
      if (changesSuper)
        throw new ForbiddenException('SUPER_ADMIN assignment is protected');
      if (
        roles
          .flatMap(({ permissions }) => permissions)
          .some(({ permission }) => !actor.keys.has(permission.key))
      ) {
        throw new ForbiddenException(
          'Cannot assign a role containing permissions you do not hold',
        );
      }
      await transaction.userRole.deleteMany({
        where: { userId, roleId: { notIn: roleIds } },
      });
      await transaction.userRole.createMany({
        data: roleIds.map((roleId) => ({
          assignedById: actorId,
          roleId,
          userId,
        })),
        skipDuplicates: true,
      });
      await transaction.platformAuditEvent.create({
        data: {
          actorUserId: actorId,
          domain: 'RBAC',
          action: 'USER_ROLES_REPLACED',
          entityType: 'User',
          entityId: userId,
          summary: 'Staff role assignments replaced.',
          metadata: {
            previousRoleIds: target.roles.map(({ role }) => role.id).sort(),
            roleIds: [...roleIds].sort(),
          },
        },
      });
    });
    return this.getUserRoles(userId);
  }

  async removeUserRole(
    actorId: string,
    userId: string,
    roleId: string,
  ): Promise<{ roles: StaffRoleSummary[]; userId: string }> {
    await this.repository.prisma.$transaction(async (transaction) => {
      await transaction.$executeRaw`SELECT pg_advisory_xact_lock(${RBAC_MUTATION_LOCK_ID})`;
      const actor = await this.requireActorPermissions(transaction, actorId, [
        'user.role.manage',
      ]);
      const assignment = await transaction.userRole.findUnique({
        include: {
          role: true,
          user: {
            include: {
              roles: {
                include: {
                  role: {
                    include: { permissions: { include: { permission: true } } },
                  },
                },
              },
            },
          },
        },
        where: { userId_roleId: { roleId, userId } },
      });
      if (!assignment) throw new NotFoundException('Role assignment not found');
      requireManageableRoles(
        actor,
        actorId,
        userId,
        assignment.user.roles.map(({ role }) => role),
      );
      if (assignment.role.name === SUPER_ADMIN_ROLE_NAME)
        throw new ForbiddenException('SUPER_ADMIN assignment is protected');
      await transaction.userRole.delete({
        where: { userId_roleId: { roleId, userId } },
      });
      await transaction.platformAuditEvent.create({
        data: {
          actorUserId: actorId,
          domain: 'RBAC',
          action: 'USER_ROLE_REMOVED',
          entityType: 'User',
          entityId: userId,
          summary: 'Staff role assignment removed.',
          metadata: { roleId },
        },
      });
    });
    return this.getUserRoles(userId);
  }

  private async getUserRoles(
    userId: string,
  ): Promise<{ roles: StaffRoleSummary[]; userId: string }> {
    const user = await this.repository.prisma.user.findUnique({
      include: {
        roles: { include: { role: true }, orderBy: { role: { name: 'asc' } } },
      },
      where: { id: userId },
    });
    if (!user) throw new NotFoundException('Staff user not found');
    return {
      roles: user.roles.map(({ role }) => ({
        displayName: staffRoleDisplayName(role.name, role.displayName),
        id: role.id,
        name: role.name,
      })),
      userId,
    };
  }

  private async requireActorPermissions(
    transaction: Prisma.TransactionClient,
    actorId: string,
    required: string[],
  ) {
    const actor = await transaction.user.findFirst({
      include: {
        roles: {
          include: {
            role: {
              include: { permissions: { include: { permission: true } } },
            },
          },
        },
      },
      where: { id: actorId, status: UserStatus.ACTIVE },
    });
    if (!actor) throw new ForbiddenException('Staff account is not active');
    const keys = new Set(
      actor.roles.flatMap(({ role }) =>
        role.permissions.map(({ permission }) => permission.key),
      ),
    );
    if (required.some((permission) => !keys.has(permission)))
      throw new ForbiddenException('Insufficient permissions');
    return {
      isAdmin: actor.roles.some(
        ({ role }) => role.isSystem && role.name === 'ADMIN',
      ),
      isOwner: actor.roles.some(
        ({ role }) => role.isSystem && role.name === SUPER_ADMIN_ROLE_NAME,
      ),
      keys,
    };
  }
}
