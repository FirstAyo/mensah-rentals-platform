import { ForbiddenException, Injectable } from '@nestjs/common';
import { prisma } from '@mensah-rentals/database';
import type {
  OperationalAssignmentSummary,
  PaginatedResponse,
} from '@mensah-rentals/types';
import { z } from 'zod';

export const operationalAssignmentPermission =
  'operations.assignment.view' as const;
export const operationalAssignmentQuery = z
  .object({ page: z.coerce.number().int().min(1).max(100).default(1) })
  .strict();

@Injectable()
export class OperationalAssignmentService {
  async list(
    actorId: string,
    kind: 'rental-requests' | 'rental-orders',
    page: number,
  ): Promise<PaginatedResponse<OperationalAssignmentSummary>> {
    const pageSize = 15;
    const where = { assignedToUserId: actorId };
    const skip = (page - 1) * pageSize;
    return prisma.$transaction(
      async (tx) => {
        const actor = await tx.user.findFirst({
          where: {
            id: actorId,
            status: 'ACTIVE',
            roles: {
              some: {
                role: {
                  permissions: {
                    some: {
                      permission: { key: operationalAssignmentPermission },
                    },
                  },
                },
              },
            },
          },
          select: { id: true },
        });
        if (!actor)
          throw new ForbiddenException('Assignment view permission required');
        let total: number;
        let items: OperationalAssignmentSummary[];
        if (kind === 'rental-requests') {
          const [count, records] = await Promise.all([
            tx.rentalRequest.count({ where }),
            tx.rentalRequest.findMany({
              where,
              skip,
              take: pageSize,
              orderBy: [{ submittedAt: 'desc' }, { id: 'asc' }],
              select: {
                referenceNumber: true,
                status: true,
                rentalStartDate: true,
                assignedAt: true,
                currentRevision: { select: { rentalStartDate: true } },
              },
            }),
          ]);
          total = count;
          items = records.map((item) => ({
            reference: item.referenceNumber,
            status: item.status,
            rentalStartDate: (
              item.currentRevision?.rentalStartDate ?? item.rentalStartDate
            )
              .toISOString()
              .slice(0, 10),
            assignedAt: item.assignedAt?.toISOString() ?? null,
          }));
        } else {
          const [count, records] = await Promise.all([
            tx.rentalOrder.count({ where }),
            tx.rentalOrder.findMany({
              where,
              skip,
              take: pageSize,
              orderBy: [{ confirmedAt: 'desc' }, { id: 'asc' }],
              select: {
                orderNumber: true,
                status: true,
                rentalStartDateSnapshot: true,
                assignedAt: true,
                fulfilment: { select: { status: true } },
                activeRental: { select: { status: true } },
              },
            }),
          ]);
          total = count;
          items = records.map((item) => ({
            reference: item.orderNumber,
            status:
              item.activeRental?.status ??
              item.fulfilment?.status ??
              item.status,
            rentalStartDate: item.rentalStartDateSnapshot
              .toISOString()
              .slice(0, 10),
            assignedAt: item.assignedAt?.toISOString() ?? null,
          }));
        }
        return {
          items,
          meta: {
            page,
            pageSize,
            total,
            totalPages: Math.ceil(total / pageSize),
          },
        };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }
}
