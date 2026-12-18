import {
  ForbiddenException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { InventoryState, prisma, type Prisma } from '@mensah-rentals/database';
import { z } from 'zod';
import { createCsv } from '../reporting/csv-export';
import { inventoryReportPdf } from './inventory-export-pdf';
import { inventoryReportXlsx } from './inventory-export-xlsx';

export const INVENTORY_EXPORT_PERMISSIONS = [
  'inventory.view',
  'inventory.quantity.view',
  'inventory.export',
] as const;
export const inventoryExportSchema = z
  .object({
    format: z.enum(['csv', 'pdf', 'xlsx']),
    lifecycle: z.enum(['ACTIVE', 'ARCHIVED', 'ALL']).default('ACTIVE'),
    trackingMode: z.enum(['BULK', 'SERIALIZED']).optional(),
    categoryId: z.string().cuid().optional(),
    selectedIds: z.array(z.string().cuid()).min(1).max(200).optional(),
    search: z.string().trim().max(120).optional(),
    includeSerializedAssets: z.boolean().optional(),
  })
  .strict()
  .refine(
    (input) =>
      !input.includeSerializedAssets ||
      (input.format === 'xlsx' && input.trackingMode !== 'BULK'),
    'Serialized asset detail requires Excel and serialized inventory.',
  );
const states = Object.values(InventoryState);
const maxRows = 2000;
const maxAssets = 5000;
type ExportInput = z.infer<typeof inventoryExportSchema>;
export type PhysicalCounts = Record<InventoryState, number>;
function zeroPhysical(): PhysicalCounts {
  return {
    RENTABLE: 0,
    RENTED: 0,
    DAMAGED: 0,
    MAINTENANCE: 0,
    MISSING: 0,
    LOST: 0,
    RETIRED: 0,
  };
}

function exportWhere(input: ExportInput): Prisma.InventoryWhereInput {
  return {
    ...(input.lifecycle === 'ALL'
      ? {}
      : { isActive: input.lifecycle === 'ACTIVE' }),
    ...(input.trackingMode ? { trackingMode: input.trackingMode } : {}),
    ...(input.selectedIds ? { id: { in: input.selectedIds } } : {}),
    product: {
      ...(input.categoryId ? { categoryId: input.categoryId } : {}),
      ...(input.search
        ? {
            name: {
              contains: input.search.replace(/[\\%_]/g, '\\$&'),
              mode: 'insensitive',
            },
          }
        : {}),
    },
  };
}

async function requireExport(tx: Prisma.TransactionClient, actorId: string) {
  const actor = await tx.user.findFirst({
    where: { id: actorId, status: 'ACTIVE' },
    select: {
      roles: {
        select: {
          role: {
            select: {
              isSystem: true,
              name: true,
              permissions: {
                select: { permission: { select: { key: true } } },
              },
            },
          },
        },
      },
    },
  });
  const roles = actor?.roles.map(({ role }) => role) ?? [];
  const keys = new Set(
    roles.flatMap(({ permissions }) =>
      permissions.map(({ permission }) => permission.key),
    ),
  );
  if (
    !roles.some(
      (role) => role.isSystem && ['SUPER_ADMIN', 'ADMIN'].includes(role.name),
    ) ||
    !INVENTORY_EXPORT_PERMISSIONS.every((key) => keys.has(key))
  )
    throw new ForbiddenException(
      'Inventory export requires a permitted Owner or Admin',
    );
}

@Injectable()
export class InventoryExportService {
  async preview(actorId: string, input: ExportInput) {
    return prisma.$transaction(
      async (tx) => {
        await requireExport(tx, actorId);
        const where = exportWhere(input);
        const count = await tx.inventory.count({ where });
        if (!input.includeSerializedAssets) return { count, limit: maxRows };
        const assetCount = await tx.inventoryItem.count({
          where: { inventory: { ...where, trackingMode: 'SERIALIZED' } },
        });
        return { count, limit: maxRows, assetCount, assetLimit: maxAssets };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }

  async download(actorId: string, input: ExportInput) {
    const safeFilters = {
      lifecycle: input.lifecycle,
      trackingMode: input.trackingMode ?? null,
      categoryId: input.categoryId ?? null,
      selectionCount: input.selectedIds?.length ?? null,
      searchApplied: Boolean(input.search),
      includeSerializedAssets: Boolean(input.includeSerializedAssets),
    };
    const snapshot = await prisma.$transaction(
      async (tx) => {
        await requireExport(tx, actorId);
        const generatedAt = new Date();
        const products = await tx.inventory.findMany({
          where: exportWhere(input),
          take: maxRows + 1,
          orderBy: [{ product: { name: 'asc' } }, { id: 'asc' }],
          select: {
            id: true,
            isActive: true,
            trackingMode: true,
            updatedAt: true,
            product: {
              select: { name: true, category: { select: { name: true } } },
            },
          },
        });
        if (products.length > maxRows)
          return {
            limitExceeded: true as const,
            count: products.length,
            limitedBy: 'INVENTORY',
          };
        const bulkIds = products
          .filter(({ trackingMode }) => trackingMode === 'BULK')
          .map(({ id }) => id);
        const serializedIds = products
          .filter(({ trackingMode }) => trackingMode === 'SERIALIZED')
          .map(({ id }) => id);
        const serializedAssets = input.includeSerializedAssets
          ? await tx.inventoryItem.findMany({
              where: { inventoryId: { in: serializedIds } },
              take: maxAssets + 1,
              orderBy: [{ inventoryId: 'asc' }, { assetNumber: 'asc' }],
              select: {
                inventoryId: true,
                assetNumber: true,
                serialNumber: true,
                status: true,
                updatedAt: true,
              },
            })
          : undefined;
        if (serializedAssets && serializedAssets.length > maxAssets)
          return {
            limitExceeded: true as const,
            count: products.length,
            limitedBy: 'SERIALIZED_ASSETS',
          };
        const names = new Map(
          products.map(({ id, product }) => [id, product.name]),
        );
        const [movements, assets, commitments] = await Promise.all([
          tx.inventoryTransaction.groupBy({
            by: ['inventoryId', 'fromState', 'toState'],
            where: { inventoryId: { in: bulkIds } },
            _sum: { quantity: true },
          }),
          tx.inventoryItem.groupBy({
            by: ['inventoryId', 'status'],
            where: { inventoryId: { in: serializedIds } },
            _count: { _all: true },
          }),
          tx.inventoryReservationItem.groupBy({
            by: ['inventoryId'],
            where: {
              inventoryId: { in: products.map(({ id }) => id) },
              reservedQuantity: { gt: 0 },
              inventoryReservation: {
                status: {
                  in: ['PARTIALLY_RESERVED', 'RESERVED', 'PARTIALLY_CONSUMED'],
                },
              },
            },
            _sum: { reservedQuantity: true },
          }),
        ]);
        const physical = new Map(
          products.map(({ id }) => [id, zeroPhysical()]),
        );
        for (const row of movements) {
          const counts = physical.get(row.inventoryId);
          if (counts && row.fromState)
            counts[row.fromState] -= row._sum.quantity ?? 0;
          if (counts && row.toState)
            counts[row.toState] += row._sum.quantity ?? 0;
        }
        for (const row of assets) {
          const counts = physical.get(row.inventoryId);
          if (counts) counts[row.status] = row._count._all;
        }
        const reserved = new Map(
          commitments.map(({ inventoryId, _sum }) => [
            inventoryId,
            _sum.reservedQuantity ?? 0,
          ]),
        );
        return {
          limitExceeded: false as const,
          generatedAt,
          serializedAssets: serializedAssets?.map((asset) => ({
            ...asset,
            product: names.get(asset.inventoryId)!,
          })),
          products: products.map((product) => ({
            ...product,
            states: physical.get(product.id) ?? zeroPhysical(),
            commitments: reserved.get(product.id) ?? 0,
          })),
        };
      },
      { isolationLevel: 'RepeatableRead', timeout: 12_000 },
    );
    const rows = snapshot.limitExceeded
      ? []
      : snapshot.products.map((row, index) => [
          index + 1,
          row.product.name,
          row.product.category.name,
          row.id,
          row.trackingMode,
          row.isActive ? 'Active' : 'Archived',
          states.reduce((total, state) => total + row.states[state], 0),
          row.commitments,
          ...states.map((state) => row.states[state]),
          row.updatedAt.toISOString(),
        ]);
    const headers = [
      '#',
      'Product',
      'Category',
      'Inventory reference',
      'Tracking',
      'Lifecycle',
      'Tracked physical total',
      'Remaining reservation commitments',
      ...states,
      'Inventory metadata updated (UTC)',
    ];
    const filtersLabel = [
      input.lifecycle,
      input.trackingMode ?? 'All tracking',
      input.categoryId ? 'Category filter' : 'All categories',
      input.selectedIds
        ? `${input.selectedIds.length} selected`
        : 'All matching rows',
      input.search ? 'Search applied' : '',
    ]
      .filter(Boolean)
      .join(', ');
    const content = snapshot.limitExceeded
      ? null
      : input.format === 'pdf'
        ? await inventoryReportPdf(
            headers,
            rows,
            snapshot.generatedAt,
            filtersLabel,
          )
        : input.format === 'xlsx'
          ? inventoryReportXlsx(
              headers,
              rows,
              snapshot.generatedAt,
              filtersLabel,
              snapshot.serializedAssets,
            )
          : createCsv(headers, rows);
    await prisma.$transaction(async (tx) => {
      await requireExport(tx, actorId);
      await tx.platformAuditEvent.create({
        data: {
          actorUserId: actorId,
          domain: 'INVENTORY',
          action: 'INVENTORY_EXPORT',
          entityType: 'Inventory',
          summary: content
            ? 'Inventory export prepared.'
            : 'Inventory export exceeded row limit.',
          metadata: {
            format: input.format,
            scope: safeFilters,
            outcome: content ? 'SUCCESS' : 'LIMIT_EXCEEDED',
            rowCount: snapshot.limitExceeded ? snapshot.count : rows.length,
            assetRowCount: snapshot.limitExceeded
              ? null
              : (snapshot.serializedAssets?.length ?? null),
          },
        },
      });
    });
    if (snapshot.limitExceeded || content === null)
      throw new UnprocessableEntityException(
        snapshot.limitExceeded && snapshot.limitedBy === 'SERIALIZED_ASSETS'
          ? 'Too many serialized assets. Narrow the export filters or turn off asset detail.'
          : 'Too many records. Narrow the export filters.',
      );
    return {
      content,
      mime:
        input.format === 'pdf'
          ? 'application/pdf'
          : input.format === 'xlsx'
            ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
            : 'text/csv; charset=utf-8',
      filename: `mensah-rentals-inventory-${snapshot.generatedAt.toISOString().slice(0, 10)}.${input.format}`,
    };
  }
}
