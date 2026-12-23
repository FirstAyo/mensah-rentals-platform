import { afterEach, describe, expect, it, vi } from 'vitest';

import { apiRequest } from './api';

describe('mobile public API client', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('refuses to call administrative routes', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(apiRequest('/admin/products')).rejects.toThrow(
      'The mobile client can only call public API routes.',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('declares the native client without sending an Origin header', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        headers: { 'Content-Type': 'application/json' },
        status: 200,
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await apiRequest('/public/cart/items/chair', {
      body: JSON.stringify({ desiredQuantity: 2 }),
      method: 'PUT',
    });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const headers = new Headers(init.headers);
    expect(headers.get('x-mensah-client')).toBe('mobile-v1');
    expect(headers.get('origin')).toBeNull();
    expect(headers.get('content-type')).toBe('application/json');
  });
});
