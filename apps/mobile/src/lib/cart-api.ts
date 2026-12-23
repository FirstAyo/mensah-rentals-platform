import type {
  PublicCartEnquiryReceiptResponse,
  PublicCartResponse,
} from '@mensah-rentals/types';
import type { SubmitCartEnquiryInput } from '@mensah-rentals/validation';

import { apiRequest } from './api';
import { cartTokenStore } from './cart-token';

async function cartRequest(
  path = '',
  init: RequestInit & { body?: string } = {},
) {
  const token = await cartTokenStore.get();
  const headers = new Headers(init.headers);
  if (token) headers.set('x-rental-cart-token', token);
  const result = await apiRequest<PublicCartResponse>(`/public/cart${path}`, {
    ...init,
    headers,
  });
  const nextToken = result.response.headers.get('x-rental-cart-token');
  if (nextToken) await cartTokenStore.set(nextToken);
  if (result.response.headers.get('x-rental-cart-clear') === 'true') {
    await cartTokenStore.clear();
  }
  return result.body;
}

export const getCart = () => cartRequest();

export const setCartItem = (productSlug: string, desiredQuantity: number) =>
  cartRequest(`/items/${encodeURIComponent(productSlug)}`, {
    method: 'PUT',
    body: JSON.stringify({ desiredQuantity }),
  });

export const removeCartItem = (productSlug: string) =>
  cartRequest(`/items/${encodeURIComponent(productSlug)}`, {
    method: 'DELETE',
    body: '{}',
  });

export const clearCart = () =>
  cartRequest('', { method: 'DELETE', body: '{}' });

export async function submitCartEnquiry(input: SubmitCartEnquiryInput) {
  const token = await cartTokenStore.get();
  const headers = new Headers();
  if (token) headers.set('x-rental-cart-token', token);
  const result = await apiRequest<PublicCartEnquiryReceiptResponse>(
    '/public/cart/enquiries',
    { method: 'POST', headers, body: JSON.stringify(input) },
  );
  await cartTokenStore.clear();
  return result.body;
}
