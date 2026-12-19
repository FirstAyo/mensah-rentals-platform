import { expect, it, vi } from 'vitest';
import { loadInventoryProducts } from './inventory-products';

it('loads every page including public, in-house and unpublished products after 100', async () => {
  const rows = Array.from({ length: 203 }, (_, index) => ({
    id: String(index),
    isActive: index % 3 === 0,
    isInHouse: index % 3 === 1,
  }));
  const fetcher = vi.fn(async (url: RequestInfo | URL) => {
    const page = Number(
      new URL(String(url), 'http://localhost').searchParams.get('page'),
    );
    expect(url).toBe(`/api/catalogue/products?page=${page}&pageSize=100`);
    return Response.json({
      items: rows.slice((page - 1) * 100, page * 100),
      meta: { total: 203, totalPages: 3 },
    });
  });
  expect(
    await loadInventoryProducts(new AbortController().signal, fetcher),
  ).toEqual(rows);
  expect(fetcher).toHaveBeenCalledTimes(3);
});

it('does not present a partial catalogue as complete', async () => {
  await expect(
    loadInventoryProducts(new AbortController().signal, async () =>
      Response.json({
        items: [{ id: 'one' }],
        meta: { total: 2, totalPages: 1 },
      }),
    ),
  ).rejects.toThrow();
});
