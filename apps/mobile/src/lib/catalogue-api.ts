import type {
  PaginatedResponse,
  PublicCategoryResponse,
  PublicProductDetailResponse,
  PublicProductSummaryResponse,
} from '@mensah-rentals/types';

import { apiRequest } from './api';

export async function getCategories() {
  return (
    await apiRequest<PaginatedResponse<PublicCategoryResponse>>(
      '/public/categories?page=1&pageSize=100',
    )
  ).body;
}

export async function getProducts(input: {
  categorySlug?: string;
  search?: string;
}) {
  const query = new URLSearchParams({
    page: '1',
    pageSize: '100',
    sort: 'newest',
  });
  if (input.categorySlug) query.set('categorySlug', input.categorySlug);
  if (input.search?.trim()) query.set('search', input.search.trim());
  return (
    await apiRequest<PaginatedResponse<PublicProductSummaryResponse>>(
      `/public/products?${query.toString()}`,
    )
  ).body;
}

export async function getProduct(categorySlug: string, productSlug: string) {
  return (
    await apiRequest<PublicProductDetailResponse>(
      `/public/products/${encodeURIComponent(categorySlug)}/${encodeURIComponent(productSlug)}`,
    )
  ).body;
}
