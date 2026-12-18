import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { prisma } from '@mensah-rentals/database';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MaintenanceService } from './maintenance.service';

vi.mock('@mensah-rentals/database', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@mensah-rentals/database')>()),
  prisma: { $transaction: vi.fn() },
}));

const permissions = [
  'maintenance.view',
  'maintenance.note',
  'inspection.view',
  'inspection.perform',
];
const role = (name: string) => ({
  role: {
    name,
    isSystem: true,
    permissions: permissions.map((key) => ({ permission: { key } })),
  },
});

let actor = { roles: [role('STAFF')] };
const workOrder = {
  id: 'target',
  inventoryId: 'stock',
  assignedStaffUserId: 'other',
};
const model = {
  count: vi.fn(async () => 0),
  findMany: vi.fn(async () => []),
  findUnique: vi.fn(),
};
const tx = {
  $executeRaw: vi.fn(),
  $queryRaw: vi.fn().mockResolvedValue([{ id: 'target' }]),
  user: { findFirst: vi.fn(async () => actor) },
  maintenanceWorkOrder: model,
  equipmentInspection: { ...model, findUnique: vi.fn() },
  maintenanceOperation: { findUnique: vi.fn() },
};
const service = new MaintenanceService();
const query = {
  page: 2,
  pageSize: 10,
  assignedToUserId: 'other',
  search: 'test',
  sortBy: 'createdAt' as const,
  sortDirection: 'desc' as const,
};

beforeEach(() => {
  vi.clearAllMocks();
  actor = { roles: [role('STAFF')] };
  vi.mocked(prisma.$transaction).mockImplementation(((
    callback: (tx: unknown) => unknown,
  ) => callback(tx)) as unknown as typeof prisma.$transaction);
  model.findUnique.mockResolvedValue(null);
  tx.equipmentInspection.findUnique.mockResolvedValue(null);
});

describe('warehouse maintenance assignment scope', () => {
  it('intersects assignee and search with the live staff scope before lookup and count', async () => {
    await service.listWorkOrders('warehouse', query);
    const where = expect.objectContaining({
      AND: { assignedStaffUserId: 'warehouse' },
      assignedStaffUserId: 'other',
      OR: expect.any(Array),
    });
    expect(model.count).toHaveBeenCalledWith({ where });
    expect(model.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where, take: 10, skip: 10 }),
    );
  });

  it('scopes both kinds of direct-ID lookup, including unassigned records', async () => {
    await expect(
      service.workOrder('warehouse', 'target'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(model.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'target', assignedStaffUserId: 'warehouse' },
      }),
    );
    await expect(
      service.inspection('warehouse', 'target'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.equipmentInspection.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'target', assignedStaffUserId: 'warehouse' },
      }),
    );
  });

  it('intersects a request for unassigned inspections with an employee’s scope', async () => {
    await service.listInspections('warehouse', { ...query, unassigned: true });
    expect(tx.equipmentInspection.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        assignedStaffUserId: null,
        AND: { assignedStaffUserId: 'warehouse' },
      }),
    });
  });

  it('rejects a note command and replay for a reassigned record before inspecting an idempotency key', async () => {
    model.findUnique.mockResolvedValue(workOrder);
    await expect(
      service.addNote('warehouse', 'target', {
        body: 'operation',
        expectedVersion: 0,
        operationId: '00000000-0000-4000-8000-000000000001',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.maintenanceOperation.findUnique).not.toHaveBeenCalled();
  });

  it('rejects a direct inspection command for a record assigned to another employee', async () => {
    tx.equipmentInspection.findUnique.mockResolvedValue({
      ...workOrder,
      type: 'POST_MAINTENANCE',
    });
    await expect(
      service.startInspection('warehouse', 'target', {
        expectedVersion: 0,
        operationId: '00000000-0000-4000-8000-000000000001',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.maintenanceOperation.findUnique).not.toHaveBeenCalled();
  });

  it('does not let assignment replace action permission and lets managers access unassigned work', async () => {
    model.findUnique.mockResolvedValue({
      ...workOrder,
      assignedStaffUserId: 'warehouse',
    });
    await expect(
      service.start('warehouse', 'target', {
        expectedVersion: 0,
        operationId: '00000000-0000-4000-8000-000000000001',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    actor = { roles: [role('STAFF'), role('ADMIN')] };
    await service.listWorkOrders('warehouse', {
      ...query,
      assignedToUserId: undefined,
    });
    expect(model.count).toHaveBeenLastCalledWith({
      where: expect.not.objectContaining({ AND: expect.anything() }),
    });
  });
});
