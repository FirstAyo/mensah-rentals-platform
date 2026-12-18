import {
  ForbiddenException,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Prisma, prisma } from '@mensah-rentals/database';
import { z } from 'zod';
import { liveAssignedSalesActor } from './operational-scope';

type Kind = 'contact' | 'cart';
export const enquiryAssignmentSchema = z
  .object({ assigneeUserId: z.string().cuid().nullable() })
  .strict();

function eligible(kind: Kind) {
  return {
    status: 'ACTIVE' as const,
    AND: ['view', 'manage'].map((action) => ({
      roles: {
        some: {
          role: {
            permissions: {
              some: { permission: { key: `${kind}_enquiry.${action}` } },
            },
          },
        },
      },
    })),
  };
}

async function requireManager(
  tx: Prisma.TransactionClient,
  kind: Kind,
  actorId: string,
) {
  const manager = await tx.user.findFirst({
    where: {
      id: actorId,
      AND: [
        eligible(kind),
        {
          roles: {
            some: {
              role: { isSystem: true, name: { in: ['SUPER_ADMIN', 'ADMIN'] } },
            },
          },
        },
      ],
    },
    select: { id: true },
  });
  if (!manager)
    throw new ForbiddenException('Only managers can assign enquiries');
}

export async function lockEnquiry(
  tx: Prisma.TransactionClient,
  kind: Kind,
  id: string,
  assignee?: string,
) {
  const table =
    kind === 'contact'
      ? Prisma.sql`"ContactEnquiry"`
      : Prisma.sql`"CartEnquiry"`;
  const rows = await tx.$queryRaw<
    Array<{ assignedToUserId: string | null; referenceNumber: string }>
  >`
    SELECT "assignedToUserId", "referenceNumber" FROM ${table} WHERE "id" = ${id}
    ${assignee ? Prisma.sql`AND "assignedToUserId" = ${assignee}` : Prisma.empty} FOR UPDATE
  `;
  if (!rows[0]) throw new NotFoundException('Enquiry was not found');
  return rows[0];
}

export async function enquiryAssignment(
  kind: Kind,
  id: string,
  actorId: string,
) {
  return prisma.$transaction(async (tx) => {
    await requireManager(tx, kind, actorId);
    const where = { id };
    const select = { assignedToUserId: true };
    const enquiry =
      kind === 'contact'
        ? await tx.contactEnquiry.findUnique({ where, select })
        : await tx.cartEnquiry.findUnique({ where, select });
    if (!enquiry) throw new NotFoundException('Enquiry was not found');
    const candidates = await tx.user.findMany({
      where: eligible(kind),
      select: { id: true, firstName: true, lastName: true },
      orderBy: [{ firstName: 'asc' }, { lastName: 'asc' }, { id: 'asc' }],
    });
    const domain = kind === 'contact' ? 'CONTACT_ENQUIRY' : 'CART_ENQUIRY';
    const history = await tx.platformAuditEvent.findMany({
      where: {
        entityType: domain,
        entityId: id,
        action: `${domain}_ASSIGNMENT_CHANGED`,
      },
      orderBy: [{ occurredAt: 'desc' }, { id: 'desc' }],
      take: 20,
      select: {
        id: true,
        occurredAt: true,
        summary: true,
        actor: { select: { firstName: true, lastName: true } },
      },
    });
    return { ...enquiry, candidates, history };
  });
}

export async function assignEnquiry(
  kind: Kind,
  id: string,
  actorId: string,
  assigneeUserId: string | null,
) {
  await prisma.$transaction(async (tx) => {
    await requireManager(tx, kind, actorId);
    const current = await lockEnquiry(tx, kind, id);
    if (current.assignedToUserId === assigneeUserId) return;
    if (
      assigneeUserId &&
      !(await tx.user.findFirst({
        where: { id: assigneeUserId, ...eligible(kind) },
        select: { id: true },
      }))
    ) {
      throw new UnprocessableEntityException(
        'Choose an active employee who can manage this queue',
      );
    }
    const data = { assignedToUserId: assigneeUserId };
    if (kind === 'contact')
      await tx.contactEnquiry.update({ where: { id }, data });
    else await tx.cartEnquiry.update({ where: { id }, data });
    const domain = kind === 'contact' ? 'CONTACT_ENQUIRY' : 'CART_ENQUIRY';
    await tx.platformAuditEvent.create({
      data: {
        action: `${domain}_ASSIGNMENT_CHANGED`,
        actorUserId: actorId,
        domain,
        entityId: id,
        entityReference: current.referenceNumber,
        entityType: domain,
        metadata: {
          previousAssigneeUserId: current.assignedToUserId,
          assigneeUserId,
        },
        sourceKey: `${kind}-enquiry-assignment:${randomUUID()}`,
        summary: assigneeUserId
          ? 'Enquiry assignment changed.'
          : 'Enquiry unassigned.',
      },
    });
  });
  return enquiryAssignment(kind, id, actorId);
}

export async function scopedEnquiryMutation(
  tx: Prisma.TransactionClient,
  kind: Kind,
  id: string,
  actorId: string,
) {
  if (
    !(await tx.user.findFirst({
      where: {
        id: actorId,
        status: 'ACTIVE',
        roles: {
          some: {
            role: {
              permissions: {
                some: { permission: { key: `${kind}_enquiry.manage` } },
              },
            },
          },
        },
      },
      select: { id: true },
    }))
  ) {
    throw new ForbiddenException('Insufficient permissions');
  }
  return lockEnquiry(tx, kind, id, await liveAssignedSalesActor(tx, actorId));
}
