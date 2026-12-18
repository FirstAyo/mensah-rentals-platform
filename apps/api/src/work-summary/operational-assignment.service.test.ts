import { ForbiddenException } from '@nestjs/common';
import { prisma } from '@mensah-rentals/database';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  OperationalAssignmentService,
  operationalAssignmentQuery,
} from './operational-assignment.service';

vi.mock('@mensah-rentals/database', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@mensah-rentals/database')>()),
  prisma: { $transaction: vi.fn() },
}));

const date = new Date('2026-12-12T00:00:00Z');
const requestRows = [
  {
    referenceNumber: 'MR-123',
    status: 'UNDER_REVIEW',
    rentalStartDate: new Date(0),
    currentRevision: { rentalStartDate: date },
    assignedAt: null,
    contactEmail: 'private',
    customerNotes: 'private',
  },
];
const orderRows = [
  {
    orderNumber: 'ORDER-123',
    status: 'CONFIRMED',
    rentalStartDateSnapshot: date,
    fulfilment: { status: 'CHECKED_OUT' },
    activeRental: { status: 'COMPLETED' },
    assignedAt: date,
    totalCents: 500n,
    deliveryAddressSnapshot: 'private',
  },
];
const tx = {
  user: { findFirst: vi.fn() },
  rentalRequest: {
    count: vi.fn(async () => 25),
    findMany: vi.fn(async () => requestRows),
  },
  rentalOrder: {
    count: vi.fn(async () => 1),
    findMany: vi.fn(async () => orderRows),
  },
};
const service = new OperationalAssignmentService();

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(prisma.$transaction).mockImplementation(((
    callback: (tx: unknown) => unknown,
  ) => callback(tx)) as unknown as typeof prisma.$transaction);
  tx.user.findFirst.mockResolvedValue({ id: 'assignee' });
});

describe('redacted operational assignment queues', () => {
  it('rejects a supplied assignee or attempted select override', () => {
    expect(
      operationalAssignmentQuery.safeParse({ assignedToUserId: 'someone-else' })
        .success,
    ).toBe(false);
    expect(
      operationalAssignmentQuery.safeParse({ select: 'contactEmail' }).success,
    ).toBe(false);
  });

  it('checks live staff permission independently of assignment', async () => {
    tx.user.findFirst.mockResolvedValueOnce(null);
    await expect(
      service.list('assignee', 'rental-requests', 1),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(tx.user.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: 'assignee', status: 'ACTIVE' }),
      }),
    );
    expect(tx.rentalRequest.findMany).not.toHaveBeenCalled();
  });

  it('goes directly to own canonical requests before paging and emits only an operational DTO', async () => {
    const result = await service.list('assignee', 'rental-requests', 2);
    expect(tx.rentalRequest.count).toHaveBeenCalledWith({
      where: { assignedToUserId: 'assignee' },
    });
    expect(tx.rentalRequest.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { assignedToUserId: 'assignee' },
        skip: 15,
        take: 15,
        select: expect.not.objectContaining({
          contactEmail: true,
          customerNotes: true,
        }),
      }),
    );
    expect(result).toEqual({
      items: [
        {
          reference: 'MR-123',
          status: 'UNDER_REVIEW',
          rentalStartDate: '2026-12-12',
          assignedAt: null,
        },
      ],
      meta: { page: 2, pageSize: 15, total: 25, totalPages: 2 },
    });
  });

  it('does not read or serialize order finances or customer data, even when legacy fixtures include them', async () => {
    const result = await service.list('assignee', 'rental-orders', 1);
    expect(tx.rentalOrder.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { assignedToUserId: 'assignee' },
        select: expect.not.objectContaining({
          totalCents: true,
          deliveryAddressSnapshot: true,
        }),
      }),
    );
    expect(result.items).toEqual([
      {
        reference: 'ORDER-123',
        status: 'COMPLETED',
        rentalStartDate: '2026-12-12',
        assignedAt: date.toISOString(),
      },
    ]);
  });
});
