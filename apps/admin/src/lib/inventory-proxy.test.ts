import { beforeEach, describe, expect, it, vi } from 'vitest';

import { proxyInventory } from './inventory-proxy';

it('protects the inventory export paths and returns a private attachment', async () => {
  const exporter = vi.fn(
    async () =>
      new Response('sample,csv', {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'inline; filename="unsafe.html"',
        },
      }),
  );
  const endpoint = 'http://localhost:3001/api/inventory/exports';
  await expect(
    proxyInventory(new Request(endpoint), ['exports'], exporter),
  ).resolves.toMatchObject({ status: 405 });
  const requestFor = (origin: string) =>
    new Request(`${endpoint}?page=3`, {
      method: 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ format: 'csv', lifecycle: 'ACTIVE' }),
    });
  await expect(
    proxyInventory(
      requestFor('https://outside.example'),
      ['exports'],
      exporter,
    ),
  ).resolves.toMatchObject({ status: 403 });
  await expect(
    proxyInventory(
      requestFor('http://localhost:3001'),
      ['exports', 'unknown'],
      exporter,
    ),
  ).resolves.toMatchObject({ status: 404 });
  expect(exporter).not.toHaveBeenCalled();
  const response = await proxyInventory(
    requestFor('http://localhost:3001'),
    ['exports'],
    exporter,
  );
  expect(response.status).toBe(200);
  expect(response.headers.get('Cache-Control')).toBe('private, no-store');
  expect(response.headers.get('Content-Disposition')).toBe(
    'attachment; filename="mensah-inventory.csv"',
  );
  expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
  expect(exporter).toHaveBeenCalledWith(
    expect.stringMatching(/\/admin\/inventory\/exports$/),
    expect.objectContaining({ cache: 'no-store' }),
  );
  const mismatch = await proxyInventory(
    requestFor('http://localhost:3001'),
    ['exports'],
    async () =>
      new Response('<html></html>', {
        headers: { 'Content-Type': 'text/html' },
      }),
  );
  expect(mismatch.status).toBe(502);
  for (const [extension, mime] of [
    ['pdf', 'application/pdf'],
    [
      'xlsx',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ],
  ] as const) {
    const binary = await proxyInventory(
      requestFor('http://localhost:3001'),
      ['exports'],
      async () =>
        new Response(Uint8Array.of(0x00, 0xff), {
          headers: { 'Content-Type': mime },
        }),
    );
    expect(binary.headers.get('Content-Disposition')).toBe(
      `attachment; filename="mensah-inventory.${extension}"`,
    );
    expect(new Uint8Array(await binary.arrayBuffer())).toEqual(
      Uint8Array.of(0x00, 0xff),
    );
  }
});

beforeEach(() => {
  process.env.ADMIN_ORIGIN = 'http://localhost:3001';
  process.env.API_INTERNAL_URL = 'http://localhost:4000';
  process.env.STAFF_SESSION_COOKIE_NAME = 'mensah_staff_session';
});

describe('inventory BFF', () => {
  it('rejects unallowlisted paths and foreign mutation origins', async () => {
    expect(
      (
        await proxyInventory(
          new Request('http://localhost:3001/api/inventory/secrets/private'),
          ['secrets', 'private'],
          vi.fn(),
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await proxyInventory(
          new Request('http://localhost:3001/api/inventory', {
            method: 'POST',
            headers: { Origin: 'https://evil.test' },
          }),
          [],
          vi.fn(),
        )
      ).status,
    ).toBe(403);
  });

  it('forwards only the named cookie and allowlisted query', async () => {
    const fetcher = vi.fn(
      async (_url: string | URL | Request, init?: RequestInit) => {
        const headers = new Headers(init?.headers);
        expect(headers.get('cookie')).toBe('mensah_staff_session=good');
        return Response.json({ items: [] });
      },
    );
    await proxyInventory(
      new Request('http://localhost:3001/api/inventory?page=1&secret=x', {
        headers: { Cookie: 'other=bad; mensah_staff_session=good' },
      }),
      [],
      fetcher,
    );
    expect(String(fetcher.mock.calls[0]?.[0])).toBe(
      'http://localhost:4000/admin/inventory?page=1',
    );
  });

  it('allows only the explicit inventory-management routes and methods', async () => {
    const fetcher = vi.fn(async () => Response.json({ ok: true }));
    const mutation = (path: string, method: string) =>
      proxyInventory(
        new Request(`http://localhost:3001/api/inventory/${path}`, {
          method,
          headers: {
            'Content-Type': 'application/json',
            Origin: 'http://localhost:3001',
          },
          body: method === 'GET' ? undefined : '{}',
        }),
        path.split('/'),
        fetcher,
      );

    expect((await mutation('abc123', 'PATCH')).status).toBe(200);
    expect((await mutation('abc123', 'DELETE')).status).toBe(200);
    expect((await mutation('abc123/lifecycle', 'GET')).status).toBe(200);
    expect((await mutation('abc123/stock-additions', 'POST')).status).toBe(200);
    expect((await mutation('abc123/stock-reductions', 'POST')).status).toBe(
      200,
    );
    expect((await mutation('abc123/archive', 'POST')).status).toBe(200);
    expect((await mutation('abc123/restore', 'POST')).status).toBe(200);
    expect((await mutation('abc123/archive', 'DELETE')).status).toBe(404);
  });

  it('requires bounded JSON bodies for mutations', async () => {
    const fetcher = vi.fn();
    const request = (contentType: string, body: string) =>
      proxyInventory(
        new Request('http://localhost:3001/api/inventory/abc123', {
          method: 'PATCH',
          headers: {
            'Content-Type': contentType,
            Origin: 'http://localhost:3001',
          },
          body,
        }),
        ['abc123'],
        fetcher,
      );
    expect((await request('text/plain', '{}')).status).toBe(415);
    expect(
      (await request('application/json', 'x'.repeat(16 * 1024 + 1))).status,
    ).toBe(413);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('forwards the lifecycle filter but strips unrelated list data', async () => {
    const fetcher = vi.fn(
      async (url: string | URL | Request, init?: RequestInit) => {
        void url;
        void init;
        return Response.json({ items: [] });
      },
    );
    await proxyInventory(
      new Request(
        'http://localhost:3001/api/inventory?lifecycle=ARCHIVED&internalNotes=secret',
      ),
      [],
      fetcher,
    );
    expect(String(fetcher.mock.calls[0]?.[0])).toBe(
      'http://localhost:4000/admin/inventory?lifecycle=ARCHIVED',
    );
  });
});
