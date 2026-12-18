import { Inject, Injectable } from '@nestjs/common';
import { prisma, QuoteRevisionState } from '@mensah-rentals/database';
import type {
  AdminWorkSummaryResponse,
  StaffUserResponse,
} from '@mensah-rentals/types';
import { FeatureSettingsService } from '../feature-settings/feature-settings.service';
import {
  assignedSalesActor,
  isWarehouseScoped,
} from '../authorization/operational-scope';

@Injectable()
export class WorkSummaryService {
  constructor(
    @Inject(FeatureSettingsService)
    private readonly features: FeatureSettingsService,
  ) {}

  async get(actor: StaffUserResponse): Promise<AdminWorkSummaryResponse> {
    const permissions = new Set(actor.permissionKeys);
    const scoped = isWarehouseScoped(actor.roles);
    const assignment = scoped ? { assignedStaffUserId: actor.id } : {};
    const salesActor = assignedSalesActor(actor);
    const requestAssignment = salesActor
      ? { assignedToUserId: salesActor }
      : {};
    const quoteAssignment = salesActor
      ? { rentalRequest: requestAssignment }
      : {};
    const orderAssignment = salesActor
      ? { rentalOrder: requestAssignment }
      : {};
    const returnAssignment = salesActor
      ? { activeRental: orderAssignment }
      : {};
    const issueAssignment = salesActor
      ? { rentalReturn: returnAssignment }
      : {};
    const now = new Date();
    const todayUtc = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
    );
    const response: AdminWorkSummaryResponse = {
      generatedAt: now.toISOString(),
    };

    if (permissions.has('rental_request.view')) {
      const [submittedAwaitingReview, underReview, approvedCandidates] =
        await Promise.all([
          prisma.rentalRequest.count({
            where: {
              ...requestAssignment,
              status: { in: ['SUBMITTED', 'RE_REVIEW_REQUIRED'] },
            },
          }),
          prisma.rentalRequest.count({
            where: { ...requestAssignment, status: 'UNDER_REVIEW' },
          }),
          permissions.has('quote.create')
            ? prisma.rentalRequest.findMany({
                where: {
                  ...requestAssignment,
                  status: { in: ['APPROVED', 'PARTIALLY_APPROVED'] },
                  currentRevision: {
                    is: { decision: { is: { supersededAt: null } } },
                  },
                },
                select: {
                  currentRevision: {
                    select: {
                      decision: {
                        select: { id: true },
                      },
                    },
                  },
                  quote: {
                    select: {
                      revisions: {
                        select: { rentalRequestDecisionId: true },
                      },
                    },
                  },
                },
              })
            : Promise.resolve([]),
        ]);
      const approvedAwaitingQuote = approvedCandidates.filter((request) => {
        const decisionId = request.currentRevision?.decision?.id;
        return (
          decisionId &&
          !request.quote?.revisions.some(
            (revision) => revision.rentalRequestDecisionId === decisionId,
          )
        );
      }).length;
      response.rentalRequests = {
        submittedAwaitingReview,
        underReview,
        ...(permissions.has('quote.create') ? { approvedAwaitingQuote } : {}),
      };
    }

    if (permissions.has('quote.view')) {
      const [sentAwaitingResponse, acceptedAwaitingOrder] = await Promise.all([
        prisma.quote.count({
          where: {
            ...quoteAssignment,
            customerRevision: {
              is: {
                validUntil: { gt: now },
                lifecycle: {
                  is: {
                    state: {
                      in: [QuoteRevisionState.SENT, QuoteRevisionState.VIEWED],
                    },
                  },
                },
                customerAccess: {
                  some: {
                    revokedAt: null,
                    expiresAt: { gt: now },
                  },
                },
              },
            },
          },
        }),
        permissions.has('order.create')
          ? prisma.quote.count({
              where: {
                ...quoteAssignment,
                rentalOrder: { is: null },
                customerRevision: {
                  is: {
                    lifecycle: {
                      is: { state: QuoteRevisionState.ACCEPTED },
                    },
                  },
                },
              },
            })
          : Promise.resolve(0),
      ]);
      response.quotes = {
        sentAwaitingResponse,
        ...(permissions.has('order.create') ? { acceptedAwaitingOrder } : {}),
      };
    }

    if (permissions.has('order.view')) {
      const upcomingRentalDates = await prisma.rentalOrder.count({
        where: {
          status: 'CONFIRMED',
          rentalStartDateSnapshot: { gte: todayUtc },
        },
      });
      response.orders = { upcomingRentalDates };
    }

    if (permissions.has('inventory.reservation.view')) {
      const [
        awaitingReservation,
        partiallyReserved,
        fullyReserved,
        shortfallItems,
        upcomingReservations,
      ] = await Promise.all([
        prisma.rentalOrder.count({
          where: {
            status: 'CONFIRMED',
            reservationStatus: {
              in: ['NOT_RESERVED', 'RESERVATION_FAILED'],
            },
            OR: [
              { reservation: { is: null } },
              {
                reservation: {
                  is: { coverageStatus: 'SHORTFALL_REQUIRES_PLAN' },
                },
              },
            ],
            rentalEndDateSnapshot: { gte: todayUtc },
          },
        }),
        prisma.rentalOrder.count({
          where: {
            status: 'CONFIRMED',
            reservationStatus: 'PARTIALLY_RESERVED',
          },
        }),
        prisma.rentalOrder.count({
          where: { status: 'CONFIRMED', reservationStatus: 'RESERVED' },
        }),
        prisma.inventoryReservationItem.findMany({
          where: {
            inventoryReservation: {
              coverageStatus: 'SHORTFALL_REQUIRES_PLAN',
            },
          },
          select: {
            shortfallQuantity: true,
          },
        }),
        prisma.inventoryReservation.count({
          where: {
            coverageStatus: {
              in: ['FULLY_INTERNAL', 'SHORTFALL_ACKNOWLEDGED'],
            },
            rentalStartDateSnapshot: { gte: todayUtc },
          },
        }),
      ]);
      response.reservations = {
        awaitingReservation,
        fullyReserved,
        partiallyReserved,
        unresolvedShortfallQuantity: shortfallItems.reduce(
          (total, item) => total + item.shortfallQuantity,
          0,
        ),
        upcomingReservations,
      };
    }

    if (permissions.has('fulfilment.view')) {
      const [
        awaitingPreparation,
        preparing,
        readyForPickup,
        readyForDelivery,
        partiallyCheckedOut,
      ] = await Promise.all([
        prisma.rentalOrder.count({
          where: {
            ...requestAssignment,
            status: 'CONFIRMED',
            reservation: {
              is: {
                coverageStatus: {
                  in: ['FULLY_INTERNAL', 'SHORTFALL_ACKNOWLEDGED'],
                },
              },
            },
            fulfilment: { is: null },
          },
        }),
        prisma.orderFulfilment.count({
          where: { ...orderAssignment, status: 'PREPARING' },
        }),
        prisma.orderFulfilment.count({
          where: {
            ...orderAssignment,
            status: 'READY',
            fulfilmentMethod: 'PICKUP',
          },
        }),
        prisma.orderFulfilment.count({
          where: {
            ...orderAssignment,
            status: 'READY',
            fulfilmentMethod: { in: ['DELIVERY', 'DELIVERY_AND_SETUP'] },
          },
        }),
        prisma.orderFulfilment.count({
          where: { ...orderAssignment, status: 'PARTIALLY_CHECKED_OUT' },
        }),
      ]);
      response.fulfilment = {
        awaitingPreparation,
        preparing,
        readyForPickup,
        readyForDelivery,
        partiallyCheckedOut,
      };
    }

    if (permissions.has('active_rental.view')) {
      const tomorrowUtc = new Date(todayUtc);
      tomorrowUtc.setUTCDate(tomorrowUtc.getUTCDate() + 1);
      const [active, expectedReturnsToday, overdue] = await Promise.all([
        prisma.activeRental.count({
          where: {
            ...orderAssignment,
            status: { in: ['PARTIALLY_ACTIVE', 'ACTIVE'] },
          },
        }),
        prisma.activeRental.count({
          where: {
            ...orderAssignment,
            expectedReturnAt: { gte: todayUtc, lt: tomorrowUtc },
            status: { in: ['PARTIALLY_ACTIVE', 'ACTIVE'] },
          },
        }),
        prisma.activeRental.count({
          where: {
            ...orderAssignment,
            expectedReturnAt: { lt: now },
            status: { in: ['PARTIALLY_ACTIVE', 'ACTIVE'] },
          },
        }),
      ]);
      response.activeRentals = { active, expectedReturnsToday, overdue };
    }

    if (permissions.has('return.view')) {
      const [partiallyReturned, awaitingReconciliation, readyToComplete] =
        await Promise.all([
          prisma.rentalReturn.count({
            where: { ...returnAssignment, status: 'PARTIALLY_RETURNED' },
          }),
          prisma.rentalReturn.count({
            where: { ...returnAssignment, status: 'RECONCILIATION_REQUIRED' },
          }),
          prisma.rentalReturn.count({
            where: { ...returnAssignment, status: 'READY_TO_COMPLETE' },
          }),
        ]);
      response.returns = {
        partiallyReturned,
        awaitingReconciliation,
        readyToComplete,
      };
    }

    if (permissions.has('rental_issue.view')) {
      const [missing, damaged, unresolved] = await Promise.all([
        prisma.rentalIssue.count({
          where: {
            ...issueAssignment,
            type: 'MISSING',
            status: { not: 'RESOLVED' },
          },
        }),
        prisma.rentalIssue.count({
          where: {
            ...issueAssignment,
            type: 'DAMAGED',
            status: { not: 'RESOLVED' },
          },
        }),
        prisma.rentalIssue.count({
          where: { ...issueAssignment, status: { not: 'RESOLVED' } },
        }),
      ]);
      response.returnIssues = { damaged, missing, unresolved };
    }

    if (permissions.has('maintenance.view')) {
      const tomorrowUtc = new Date(todayUtc);
      tomorrowUtc.setUTCDate(tomorrowUtc.getUTCDate() + 1);
      const activeStatuses = [
        'OPEN',
        'ASSIGNED',
        'IN_PROGRESS',
        'WAITING_FOR_PARTS',
        'READY_FOR_INSPECTION',
      ] as const;
      const [
        open,
        unassigned,
        dueToday,
        overdue,
        waitingForParts,
        readyForInspection,
        equipmentRows,
      ] = await Promise.all([
        prisma.maintenanceWorkOrder.count({
          where: { ...assignment, status: { in: [...activeStatuses] } },
        }),
        scoped
          ? Promise.resolve(0)
          : prisma.maintenanceWorkOrder.count({
              where: {
                assignedStaffUserId: null,
                status: { in: [...activeStatuses] },
              },
            }),
        prisma.maintenanceWorkOrder.count({
          where: {
            dueAt: { gte: todayUtc, lt: tomorrowUtc },
            ...assignment,
            status: { in: [...activeStatuses] },
          },
        }),
        prisma.maintenanceWorkOrder.count({
          where: {
            dueAt: { lt: now },
            ...assignment,
            status: { in: [...activeStatuses] },
          },
        }),
        prisma.maintenanceWorkOrder.count({
          where: { ...assignment, status: 'WAITING_FOR_PARTS' },
        }),
        prisma.maintenanceWorkOrder.count({
          where: { ...assignment, status: 'READY_FOR_INSPECTION' },
        }),
        scoped
          ? Promise.resolve([])
          : prisma.$queryRaw<Array<{ quantity: number }>>`
          SELECT COALESCE(SUM(
            CASE
              WHEN "toState" = 'MAINTENANCE' THEN "quantity"
              WHEN "fromState" = 'MAINTENANCE' THEN -"quantity"
              ELSE 0
            END
          ), 0)::int AS "quantity"
          FROM "InventoryTransaction"`,
      ]);
      response.maintenance = {
        dueToday,
        equipmentInMaintenance: equipmentRows[0]?.quantity ?? 0,
        open,
        overdue,
        readyForInspection,
        unassigned,
        waitingForParts,
      };
    }

    if (permissions.has('inspection.view')) {
      const upcomingBoundary = new Date(now);
      upcomingBoundary.setUTCDate(upcomingBoundary.getUTCDate() + 7);
      const [upcoming, overdue, failedRequiringAction] = await Promise.all([
        prisma.equipmentInspection.count({
          where: {
            status: 'SCHEDULED',
            ...assignment,
            scheduledFor: { gte: now, lte: upcomingBoundary },
          },
        }),
        prisma.equipmentInspection.count({
          where: {
            status: { in: ['SCHEDULED', 'IN_PROGRESS'] },
            ...assignment,
            scheduledFor: { lt: now },
          },
        }),
        prisma.equipmentInspection.count({
          where: {
            ...assignment,
            status: 'FAILED',
            generatedWorkOrder: { is: null },
          },
        }),
      ]);
      response.inspections = { failedRequiringAction, overdue, upcoming };
    }

    const availability = new Map(
      (await this.features.adminAvailability()).features.map((feature) => [
        feature.key,
        feature.available,
      ]),
    );
    if (!availability.get('RENTAL_REQUESTS')) delete response.rentalRequests;
    if (!availability.get('QUOTES_AND_ORDERS')) {
      delete response.quotes;
      delete response.orders;
    }
    if (!availability.get('RESERVATIONS')) delete response.reservations;
    if (!availability.get('FULFILMENT')) {
      delete response.fulfilment;
      delete response.activeRentals;
    }
    if (!availability.get('RETURNS')) delete response.returns;
    if (!availability.get('DAMAGED_RETURN_HANDLING'))
      delete response.returnIssues;
    if (!availability.get('MAINTENANCE')) delete response.maintenance;
    if (!availability.get('INSPECTIONS')) delete response.inspections;
    return response;
  }
}
