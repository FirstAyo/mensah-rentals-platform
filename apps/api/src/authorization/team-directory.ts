import { type Prisma, type PrismaClient } from '@mensah-rentals/database';
import { staffRoleDisplayName } from '@mensah-rentals/rbac';
import type {
  TeamDirectoryResponse,
  TeamMemberSummary,
} from '@mensah-rentals/types';
import { z } from 'zod';

export const teamDirectoryQuery = z
  .object({
    page: z.coerce.number().int().min(1).max(1_000).default(1),
    search: z.string().trim().max(120).optional(),
    roleId: z.string().cuid().optional(),
    status: z.enum(['ACTIVE', 'DISABLED']).optional(),
    sort: z.enum(['name', 'recent']).default('name'),
  })
  .strict();

const roleSelect = { id: true, name: true, displayName: true } as const;
const memberSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  status: true,
  createdAt: true,
  lastLoginAt: true,
  roles: {
    select: { role: { select: roleSelect } },
    orderBy: { role: { name: 'asc' } },
  },
} satisfies Prisma.UserSelect;

function mapRole(role: Prisma.RoleGetPayload<{ select: typeof roleSelect }>) {
  return {
    ...role,
    displayName: staffRoleDisplayName(role.name, role.displayName),
  };
}

function mapMember(
  member: Prisma.UserGetPayload<{ select: typeof memberSelect }>,
): TeamMemberSummary {
  return {
    ...member,
    createdAt: member.createdAt.toISOString(),
    lastLoginAt: member.lastLoginAt?.toISOString() ?? null,
    roles: member.roles.map(({ role }) => mapRole(role)),
  };
}

export async function getTeamMember(prisma: PrismaClient, id: string) {
  const member = await prisma.user.findUnique({
    where: { id },
    select: memberSelect,
  });
  return member ? mapMember(member) : null;
}

export async function listTeam(
  prisma: PrismaClient,
  { page, roleId, search, sort, status }: z.infer<typeof teamDirectoryQuery>,
): Promise<TeamDirectoryResponse> {
  const pageSize = 25;
  const terms = search
    ?.split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      const term = {
        contains: word.replace(/[\\%_]/g, '\\$&'),
        mode: 'insensitive' as const,
      };
      return { OR: [{ firstName: term }, { lastName: term }, { email: term }] };
    });
  const where: Prisma.UserWhereInput = {
    status,
    ...(roleId ? { roles: { some: { roleId } } } : {}),
    ...(terms?.length ? { AND: terms } : {}),
  };
  const [total, members, roles, active, disabled, pending] =
    await prisma.$transaction(
      [
        prisma.user.count({ where }),
        prisma.user.findMany({
          where,
          select: memberSelect,
          orderBy:
            sort === 'recent'
              ? [
                  { lastLoginAt: { sort: 'desc', nulls: 'last' } },
                  { id: 'asc' },
                ]
              : [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }],
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.role.findMany({
          select: roleSelect,
          orderBy: { name: 'asc' },
          take: 250,
        }),
        prisma.user.count({ where: { status: 'ACTIVE' } }),
        prisma.user.count({ where: { status: 'DISABLED' } }),
        prisma.staffSetup.count({
          where: {
            userId: null,
            expiresAt: { gt: new Date() },
            acceptedAt: null,
            cancelledAt: null,
          },
        }),
      ],
      { isolationLevel: 'RepeatableRead' },
    );
  return {
    members: members.map(mapMember),
    roles: roles.map(mapRole),
    page,
    pageSize,
    total,
    summary: { active, disabled, pending },
  };
}
