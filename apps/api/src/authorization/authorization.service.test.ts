import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';

import type { AuthorizationRepository } from './authorization.repository';
import { AuthorizationService } from './authorization.service';

const editorRole = {
  id: 'role-editor',
  isSystem: true,
  name: 'EDITOR',
  displayName: 'Editor',
  permissions: [{ permission: { key: 'product.view' } }],
};
const superRole = {
  id: 'role-super',
  isSystem: true,
  name: 'SUPER_ADMIN',
  displayName: 'Super Admin',
  permissions: [
    { permission: { key: 'user.role.manage' } },
    { permission: { key: 'role.super_admin.manage' } },
    { permission: { key: 'product.view' } },
  ],
};

const adminRole = { ...editorRole, id: 'role-admin', name: 'ADMIN' };

function createRoleAssignmentHarness(actorRole = 'SUPER_ADMIN') {
  const targetRoleIds = new Set<string>();
  const actorKeys = new Set([
    'user.role.manage',
    'role.super_admin.manage',
    'product.view',
  ]);
  const roles = [editorRole, superRole, adminRole];
  const target = () => ({
    id: 'target-user',
    status: 'ACTIVE',
    roles: roles
      .filter(({ id }) => targetRoleIds.has(id))
      .map((role) => ({ role })),
  });
  const transaction = {
    $executeRaw: vi.fn(),
    platformAuditEvent: { create: vi.fn() },
    role: {
      findMany: vi.fn(async ({ where }: { where: { id: { in: string[] } } }) =>
        roles.filter(({ id }) => where.id.in.includes(id)),
      ),
      findUnique: vi.fn(),
    },
    user: {
      findFirst: vi.fn(async () => ({
        roles: [
          {
            role: {
              isSystem: true,
              name: actorRole,
              permissions: [...actorKeys].map((key) => ({
                permission: { key },
              })),
            },
          },
        ],
      })),
      findUnique: vi.fn(async () => target()),
    },
    userRole: {
      createMany: vi.fn(
        async ({ data }: { data: Array<{ roleId: string }> }) => {
          data.forEach(({ roleId }) => targetRoleIds.add(roleId));
          return { count: data.length };
        },
      ),
      delete: vi.fn(
        async ({ where }: { where: { userId_roleId: { roleId: string } } }) => {
          targetRoleIds.delete(where.userId_roleId.roleId);
        },
      ),
      deleteMany: vi.fn(
        async ({ where }: { where: { roleId: { notIn: string[] } } }) => {
          [...targetRoleIds]
            .filter((id) => !where.roleId.notIn.includes(id))
            .forEach((id) => targetRoleIds.delete(id));
          return { count: 1 };
        },
      ),
      findUnique: vi.fn(
        async ({ where }: { where: { userId_roleId: { roleId: string } } }) => {
          const role = roles.find(
            ({ id }) => id === where.userId_roleId.roleId,
          );
          return role && targetRoleIds.has(role.id)
            ? { role, user: target() }
            : null;
        },
      ),
    },
  };
  const prisma = {
    $transaction: vi.fn(async (callback: (tx: typeof transaction) => unknown) =>
      callback(transaction),
    ),
    user: {
      findUnique: vi.fn(async () => target()),
    },
  };
  const service = new AuthorizationService({
    prisma,
  } as unknown as AuthorizationRepository);
  return { actorKeys, service, targetRoleIds, transaction };
}

function createPermissionHarness(
  roleName = 'CUSTOM',
  actorRole = 'SUPER_ADMIN',
) {
  const assignedPermissionIds = new Set<string>();
  const actorKeys = new Set(['role.manage_permissions', 'product.view']);
  const permission = {
    createdAt: new Date('2026-07-18T00:00:00.000Z'),
    description: 'View products.',
    id: 'permission-product-view',
    key: 'product.view',
  };
  const role = {
    _count: { users: 0 },
    createdAt: new Date('2026-07-18T00:00:00.000Z'),
    description: null,
    displayName: roleName === 'SUPER_ADMIN' ? 'Super Admin' : 'Admin',
    id: 'target-role',
    isSystem: roleName !== 'CUSTOM',
    name: roleName,
    updatedAt: new Date('2026-07-18T00:00:00.000Z'),
  };
  const transaction = {
    $executeRaw: vi.fn(),
    platformAuditEvent: { create: vi.fn() },
    permission: {
      findMany: vi.fn(async ({ where }: { where: { id: { in: string[] } } }) =>
        where.id.in.includes(permission.id) ? [permission] : [],
      ),
    },
    role: { findUnique: vi.fn(async () => role) },
    rolePermission: {
      createMany: vi.fn(
        async ({ data }: { data: Array<{ permissionId: string }> }) => {
          data.forEach(({ permissionId }) =>
            assignedPermissionIds.add(permissionId),
          );
          return { count: data.length };
        },
      ),
      deleteMany: vi.fn(async () => {
        assignedPermissionIds.clear();
        return { count: 1 };
      }),
    },
    user: {
      findFirst: vi.fn(async () => ({
        roles: [
          {
            role: {
              isSystem: true,
              name: actorRole,
              permissions: [...actorKeys].map((key) => ({
                permission: { key },
              })),
            },
          },
        ],
      })),
    },
  };
  const prisma = {
    $transaction: vi.fn(async (callback: (tx: typeof transaction) => unknown) =>
      callback(transaction),
    ),
    role: {
      findUnique: vi.fn(async () => ({
        ...role,
        permissions: assignedPermissionIds.has(permission.id)
          ? [{ permission }]
          : [],
      })),
    },
  };
  return {
    actorKeys,
    service: new AuthorizationService({
      prisma,
    } as unknown as AuthorizationRepository),
    transaction,
  };
}

describe('AuthorizationService role assignments', () => {
  it('allows Admin to manage lower roles but blocks peers and self changes', async () => {
    const harness = createRoleAssignmentHarness('ADMIN');
    await harness.service.replaceUserRoles('actor', 'target-user', [
      editorRole.id,
    ]);
    await expect(
      harness.service.replaceUserRoles('actor', 'target-user', [adminRole.id]),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      harness.service.replaceUserRoles('actor', 'actor', [editorRole.id]),
    ).rejects.toBeInstanceOf(ForbiddenException);
    harness.targetRoleIds.add(adminRole.id);
    await expect(
      harness.service.removeUserRole('actor', 'target-user', editorRole.id),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('assigns and removes a role without duplicate effective assignments', async () => {
    const harness = createRoleAssignmentHarness();
    const assigned = await harness.service.replaceUserRoles(
      'actor',
      'target-user',
      [editorRole.id],
    );
    expect(assigned.roles.map(({ name }) => name)).toEqual(['EDITOR']);
    const removed = await harness.service.removeUserRole(
      'actor',
      'target-user',
      editorRole.id,
    );
    expect(removed.roles).toEqual([]);
  });

  it('reflects permission revocation at the next mutation authorization check', async () => {
    const harness = createRoleAssignmentHarness();
    harness.actorKeys.delete('user.role.manage');
    await expect(
      harness.service.replaceUserRoles('actor', 'target-user', [editorRole.id]),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('prevents Owner removal even by an Owner', async () => {
    const harness = createRoleAssignmentHarness();
    harness.targetRoleIds.add(superRole.id);
    await expect(
      harness.service.removeUserRole('actor', 'target-user', superRole.id),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      harness.service.replaceUserRoles('actor', 'target-user', []),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('blocks Owner grants through ordinary role editing', async () => {
    const harness = createRoleAssignmentHarness();
    await expect(
      harness.service.replaceUserRoles('actor', 'target-user', [superRole.id]),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('does not assign a role containing a permission the actor lacks', async () => {
    const harness = createRoleAssignmentHarness();
    harness.actorKeys.delete('product.view');
    await expect(
      harness.service.replaceUserRoles('actor', 'target-user', [editorRole.id]),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('blocks a disabled actor during transactional reauthorization', async () => {
    const harness = createRoleAssignmentHarness();
    harness.transaction.user.findFirst.mockResolvedValueOnce(null);
    await expect(
      harness.service.replaceUserRoles('actor', 'target-user', [editorRole.id]),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('AuthorizationService role permissions', () => {
  it('blocks a non-Owner with the permission and protects other system roles', async () => {
    const admin = createPermissionHarness('CUSTOM', 'ADMIN');
    const owner = createPermissionHarness('ADMIN');
    await expect(
      admin.service.replaceRolePermissions('actor', 'target-role', []),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      owner.service.replaceRolePermissions('actor', 'target-role', []),
    ).rejects.toBeInstanceOf(ConflictException);
  });
  it('replaces role permissions and returns the new safe detail', async () => {
    const harness = createPermissionHarness();
    const result = await harness.service.replaceRolePermissions(
      'actor',
      'target-role',
      ['permission-product-view'],
    );
    expect(result.permissions.map(({ key }) => key)).toEqual(['product.view']);
  });

  it('does not grant a permission the actor lacks', async () => {
    const harness = createPermissionHarness();
    harness.actorKeys.delete('product.view');
    await expect(
      harness.service.replaceRolePermissions('actor', 'target-role', [
        'permission-product-view',
      ]),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('keeps the SUPER_ADMIN permission mapping immutable', async () => {
    const harness = createPermissionHarness('SUPER_ADMIN');
    await expect(
      harness.service.replaceRolePermissions('actor', 'target-role', []),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('rejects unknown permission IDs without writing', async () => {
    const harness = createPermissionHarness();
    await expect(
      harness.service.replaceRolePermissions('actor', 'target-role', [
        'permission-missing',
      ]),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      harness.transaction.rolePermission.deleteMany,
    ).not.toHaveBeenCalled();
  });
});
