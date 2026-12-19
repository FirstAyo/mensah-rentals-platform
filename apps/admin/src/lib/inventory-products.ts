import type {
  AdminProductResponse,
  PaginatedResponse,
} from '@mensah-rentals/types';

export async function loadInventoryProducts(
  signal: AbortSignal,
  fetcher = fetch,
) {
  const products = new Map<string, AdminProductResponse>();
  for (let page = 1; ; page++) {
    const response = await fetcher(
      `/api/catalogue/products?page=${page}&pageSize=100`,
      { signal },
    );
    if (!response.ok) throw new Error('Unable to load products.');
    const { items, meta }: PaginatedResponse<AdminProductResponse> =
      await response.json();
    for (const product of items) products.set(product.id, product);
    if (page >= meta.totalPages) {
      if (products.size !== meta.total)
        throw new Error('Product list changed while loading.');
      return Array.from(products.values());
    }
    if (!items.length) throw new Error('Incomplete product list.');
  }
}
