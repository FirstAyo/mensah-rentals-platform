import { ForbiddenException } from '@nestjs/common';
import {
  createProductSchema,
  productListQuerySchema,
  updateProductSchema,
} from '@mensah-rentals/validation';
import { describe, expect, it, vi } from 'vitest';

import type { ProductMediaService } from '../media/product-media.service';
import type { CatalogueRepository } from './catalogue.repository';
import { CatalogueService } from './catalogue.service';

const id = 'cm00000000000000000000001';
const categoryId = 'cm00000000000000000000002';
const metadata = {
  categoryId,
  name: 'Chair',
  slug: 'chair',
  shortDescription: 'Chair',
  rentalUnit: 'each',
  isFeatured: false,
  specifications: [],
};

function setup(grants: string[]) {
  const record = {
    id,
    ...metadata,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    description: null,
    category: { isActive: true, deletedAt: null },
    images: [],
    defaultUnitPriceCents: 4500n,
  };
  const tx = {
    $executeRaw: vi.fn(),
    user: {
      findFirst: vi.fn(
        async ({
          where,
        }: {
          where: {
            roles: {
              some: {
                role: {
                  permissions: { some: { permission: { key: string } } };
                };
              };
            };
          };
        }) =>
          grants.includes(where.roles.some.role.permissions.some.permission.key)
            ? { id: 'staff' }
            : null,
      ),
    },
    category: { findFirst: vi.fn(async () => ({ isActive: true })) },
    product: {
      count: vi.fn(async () => 1),
      findMany: vi.fn(async () => [record]),
      findFirst: vi.fn(async () => record),
      create: vi.fn(async () => record),
      update: vi.fn(async () => record),
    },
    productSpecification: { deleteMany: vi.fn() },
    platformAuditEvent: { create: vi.fn() },
  };
  const repository = {
    prisma: {
      ...tx,
      $transaction: async (
        work: Promise<unknown>[] | ((input: typeof tx) => unknown),
      ) => (Array.isArray(work) ? Promise.all(work) : work(tx)),
    },
  } as unknown as CatalogueRepository;
  return {
    catalogue: new CatalogueService(repository, {} as ProductMediaService),
    tx,
  };
}

describe('product publication', () => {
  it.each([
    ['PUBLIC', true, false],
    ['IN_HOUSE', false, true],
    ['UNPUBLISHED', false, false],
  ] as const)(
    'maps %s consistently on create and edit',
    async (publication, isActive, isInHouse) => {
      const { catalogue, tx } = setup(['product.create', 'product.update']);
      const input = { ...metadata, publication };
      await catalogue.createProduct(createProductSchema.parse(input), 'staff');
      await catalogue.updateProduct(
        id,
        updateProductSchema.parse(input),
        'staff',
      );
      for (const operation of [tx.product.create, tx.product.update]) {
        expect(operation).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({ isActive, isInHouse }),
          }),
        );
      }
    },
  );
});

describe('confidential catalogue pricing', () => {
  it('omits the amount from list, detail, activation and mutations unless staff has live read permission', async () => {
    const { catalogue, tx } = setup(['product.update', 'product.create']);
    const query = productListQuerySchema.parse({});
    const created = createProductSchema.parse(metadata);
    expect(created).not.toHaveProperty('defaultUnitPriceCents');
    const responses = [
      (await catalogue.listAdminProducts(query, 'staff')).items[0],
      await catalogue.getAdminProduct(id, 'staff'),
      await catalogue.activateProduct(id, 'staff'),
      await catalogue.deactivateProduct(id, 'staff'),
      await catalogue.updateProduct(
        id,
        updateProductSchema.parse(metadata),
        'staff',
      ),
      await catalogue.createProduct(created, 'staff'),
    ];
    for (const response of responses)
      expect(response).not.toHaveProperty('defaultUnitPriceCents');
    const lastUpdate = tx.product.update.mock.calls.at(-1) as unknown as [
      { data: object },
    ];
    expect(lastUpdate[0].data).not.toHaveProperty('defaultUnitPriceCents');
  });

  it.each([2500, null])(
    'blocks a forged price write (%s) before mutating catalogue data',
    async (defaultUnitPriceCents) => {
      const { catalogue, tx } = setup([
        'product.update',
        'product.create',
        'product.pricing.view',
      ]);
      const input = { ...metadata, defaultUnitPriceCents };
      await expect(
        catalogue.updateProduct(id, updateProductSchema.parse(input), 'staff'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(
        catalogue.createProduct(createProductSchema.parse(input), 'staff'),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(tx.product.update).not.toHaveBeenCalled();
      expect(tx.product.create).not.toHaveBeenCalled();
      expect(tx.productSpecification.deleteMany).not.toHaveBeenCalled();
    },
  );

  it('returns prices to staff with the live pricing permission', async () => {
    const { catalogue } = setup(['product.pricing.view']);
    const query = productListQuerySchema.parse({});
    expect(
      (await catalogue.listAdminProducts(query, 'staff')).items[0],
    ).toHaveProperty('defaultUnitPriceCents', 4500);
    expect(await catalogue.getAdminProduct(id, 'staff')).toHaveProperty(
      'defaultUnitPriceCents',
      4500,
    );
  });
});
