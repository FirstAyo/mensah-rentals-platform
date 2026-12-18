import { ForbiddenException } from '@nestjs/common';
import { prisma } from '@mensah-rentals/database';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  INVENTORY_EXPORT_PERMISSIONS,
  InventoryExportService,
  inventoryExportSchema,
} from './inventory-export.service';

const actor = (
  name: string,
  isSystem: boolean,
  keys: readonly string[] = INVENTORY_EXPORT_PERMISSIONS,
) => ({
  roles: [
    {
      role: {
        name,
        isSystem,
        permissions: keys.map((key) => ({ permission: { key } })),
      },
    },
  ],
});
const input = inventoryExportSchema.parse({ format: 'csv' });
const inventoryId = 'ck12345678901234567890123';
const now = new Date('2026-12-01T00:00:00Z');
function configure(user: unknown, trackingMode = 'BULK') {
  const tx = {
    user: { findFirst: vi.fn(async () => user) },
    inventory: {
      count: vi.fn(async () => 1),
      findMany: vi.fn(async () => [
        {
          id: inventoryId,
          trackingMode,
          isActive: true,
          updatedAt: now,
          product: { name: '=product & name', category: { name: 'Events' } },
        },
      ]),
    },
    inventoryTransaction: {
      groupBy: vi.fn(async () => [
        {
          inventoryId,
          fromState: null,
          toState: 'RENTABLE',
          _sum: { quantity: 10 },
        },
        {
          inventoryId,
          fromState: 'RENTABLE',
          toState: 'RENTED',
          _sum: { quantity: 3 },
        },
      ]),
    },
    inventoryItem: {
      groupBy: vi.fn(async () => []),
      findMany: vi.fn(async () => [
        {
          inventoryId,
          assetNumber: '0001',
          serialNumber: null,
          status: 'RENTABLE',
          updatedAt: now,
        },
      ]),
    },
    inventoryReservationItem: {
      groupBy: vi.fn(async () => [
        { inventoryId, _sum: { reservedQuantity: 4 } },
      ]),
    },
    platformAuditEvent: { create: vi.fn() },
  };
  vi.spyOn(prisma, '$transaction').mockImplementation((async (
    callback: (value: typeof tx) => unknown,
  ) => callback(tx)) as typeof prisma.$transaction);
  return tx;
}
afterEach(() => vi.restoreAllMocks());
describe('inventory snapshot export', () => {
  it.each([
    null,
    actor('ADMIN', false),
    actor('STAFF', true),
    actor('ADMIN', true, ['inventory.view', 'inventory.export']),
  ])('rejects unauthorized principals', async (principal) => {
    const tx = configure(principal);
    await expect(
      new InventoryExportService().download('actor', input),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(tx.inventory.findMany).not.toHaveBeenCalled();
  });
  it('separates physical stock from commitments, neutralizes text and writes safe audit metadata', async () => {
    const tx = configure(actor('ADMIN', true));
    const result = await new InventoryExportService().download('actor', {
      ...input,
      search: 'private search',
    });
    expect(result.content).toContain(`\uFEFF#,Product`);
    expect(result.content).toContain(
      `'=product & name,Events,${inventoryId},BULK,Active,10,4,7,3,0`,
    );
    expect(tx.inventory.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 2001,
        where: expect.objectContaining({ isActive: true }),
      }),
    );
    const audit = tx.platformAuditEvent.create.mock.calls;
    expect(JSON.stringify(audit)).toContain('SUCCESS');
    expect(JSON.stringify(audit)).not.toContain('private search');
    expect(tx.user.findFirst).toHaveBeenCalledTimes(2);
    expect(tx.inventoryItem.findMany).not.toHaveBeenCalled();
  });
  it('loads serialized identifiers only for the explicitly requested authorized, filtered Excel workbook', async () => {
    const tx = configure(actor('SUPER_ADMIN', true), 'SERIALIZED');
    const result = await new InventoryExportService().download(
      'actor',
      inventoryExportSchema.parse({
        format: 'xlsx',
        includeSerializedAssets: true,
        selectedIds: [inventoryId],
      }),
    );
    expect(result.mime).toBe(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    expect(result.content).toBeInstanceOf(Buffer);
    expect(tx.inventoryItem.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { inventoryId: { in: [inventoryId] } },
        take: 5001,
      }),
    );
    expect(JSON.stringify(tx.platformAuditEvent.create.mock.calls)).toContain(
      '"assetRowCount":1',
    );
    expect(
      inventoryExportSchema.safeParse({
        format: 'csv',
        includeSerializedAssets: true,
      }).success,
    ).toBe(false);
    expect(
      inventoryExportSchema.safeParse({
        format: 'xlsx',
        trackingMode: 'BULK',
        includeSerializedAssets: true,
      }).success,
    ).toBe(false);
  });
  it('rejects unbounded selection and unrelated filter parameters', () => {
    expect(
      inventoryExportSchema.safeParse({ format: 'csv', page: 1 }).success,
    ).toBe(false);
    expect(
      inventoryExportSchema.safeParse({
        format: 'csv',
        selectedIds: Array.from({ length: 201 }, () => inventoryId),
      }).success,
    ).toBe(false);
  });
});
