import {
  getAdminOrigin,
  getApiInternalUrl,
  getStaffSessionCookieName,
} from './auth-config';

const identifier = '[a-z0-9]+';
const MAX_JSON_BODY_BYTES = 16 * 1024;
const exportTypes = [
  { mime: 'text/csv', filename: 'mensah-inventory.csv' },
  { mime: 'application/pdf', filename: 'mensah-inventory.pdf' },
  {
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    filename: 'mensah-inventory.xlsx',
  },
] as const;
const routes = [
  { pattern: /^exports(?:\/preview)?$/, methods: new Set(['POST']) },
  { pattern: /^$/, methods: new Set(['GET', 'POST']) },
  {
    pattern: new RegExp(`^${identifier}$`),
    methods: new Set(['GET', 'PATCH', 'DELETE']),
  },
  {
    pattern: new RegExp(`^${identifier}/(quantities|transactions)$`),
    methods: new Set(['GET']),
  },
  {
    pattern: new RegExp(`^${identifier}/(items|bulk-movements)$`),
    methods: new Set(['GET', 'POST']),
  },
  {
    pattern: new RegExp(
      `^${identifier}/(stock-additions|stock-reductions|archive|restore)$`,
    ),
    methods: new Set(['POST']),
  },
  {
    pattern: new RegExp(`^${identifier}/lifecycle$`),
    methods: new Set(['GET']),
  },
  {
    pattern: new RegExp(
      `^${identifier}/items/${identifier}/state-transitions$`,
    ),
    methods: new Set(['POST']),
  },
] as const;
const queryKeys = new Set([
  'page',
  'pageSize',
  'search',
  'trackingMode',
  'lifecycle',
  'sortBy',
  'sortDirection',
]);

async function readBoundedJsonBody(request: Request): Promise<string | null> {
  const reader = request.body?.getReader();
  if (!reader) return '';
  const decoder = new TextDecoder();
  let bytes = 0;
  let result = '';
  try {
    while (true) {
      const next = await reader.read();
      if (next.done) return result + decoder.decode();
      bytes += next.value.byteLength;
      if (bytes > MAX_JSON_BODY_BYTES) {
        void reader.cancel().catch(() => undefined);
        return null;
      }
      result += decoder.decode(next.value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

export async function proxyInventory(
  request: Request,
  segments: string[],
  fetcher: typeof fetch = fetch,
) {
  const path = segments.join('/');
  const isExport = path === 'exports' || path === 'exports/preview';
  if (isExport && request.method !== 'POST')
    return Response.json(
      { message: 'Inventory export requires POST' },
      {
        status: 405,
        headers: { Allow: 'POST', 'Cache-Control': 'private, no-store' },
      },
    );
  const route = routes.find(
    ({ methods, pattern }) => pattern.test(path) && methods.has(request.method),
  );
  if (!route)
    return Response.json(
      { message: 'Inventory route not allowed' },
      { status: 404 },
    );
  const unsafe = request.method !== 'GET';
  if (unsafe && request.headers.get('origin') !== getAdminOrigin())
    return Response.json(
      { message: 'Request origin is not allowed' },
      { status: 403 },
    );
  let body: string | undefined;
  if (unsafe) {
    const mediaType = request.headers
      .get('content-type')
      ?.split(';')[0]
      ?.trim()
      .toLowerCase();
    if (mediaType !== 'application/json')
      return Response.json(
        { message: 'Content-Type must be application/json' },
        { status: 415 },
      );
    const declared = request.headers.get('content-length');
    if (declared && Number(declared) > MAX_JSON_BODY_BYTES)
      return Response.json(
        { message: 'Request body is too large' },
        { status: 413 },
      );
    const bounded = await readBoundedJsonBody(request);
    if (bounded === null)
      return Response.json(
        { message: 'Request body is too large' },
        { status: 413 },
      );
    body = bounded;
  }
  const headers = new Headers({ Accept: 'application/json' });
  const name = getStaffSessionCookieName();
  const cookie = request.headers
    .get('cookie')
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  if (cookie) headers.set('Cookie', cookie);
  if (unsafe) {
    headers.set('Content-Type', 'application/json');
    headers.set('Origin', getAdminOrigin());
  }
  const incoming = new URL(request.url);
  const query = new URLSearchParams();
  if (!isExport) {
    for (const [key, value] of incoming.searchParams)
      if (queryKeys.has(key)) query.append(key, value);
  }
  try {
    const upstream = await fetcher(
      `${getApiInternalUrl()}/admin/inventory${path ? `/${path}` : ''}${query.size ? `?${query}` : ''}`,
      {
        method: request.method,
        headers,
        body,
        cache: 'no-store',
      },
    );
    const contentType =
      upstream.headers.get('content-type') ?? 'application/json';
    const download =
      path === 'exports' && upstream.ok
        ? exportTypes.find(
            ({ mime }) =>
              contentType.split(';')[0]?.trim().toLowerCase() === mime,
          )
        : undefined;
    if (path === 'exports' && upstream.ok && !download)
      return Response.json(
        { message: 'Inventory export returned an unexpected format' },
        { status: 502, headers: { 'Cache-Control': 'private, no-store' } },
      );
    return new Response(upstream.body, {
      status: upstream.status,
      headers: {
        'Cache-Control': 'private, no-store',
        'Content-Type': contentType,
        'X-Content-Type-Options': 'nosniff',
        ...(download
          ? {
              'Content-Disposition': `attachment; filename="${download.filename}"`,
            }
          : {}),
      },
    });
  } catch {
    return Response.json(
      { message: 'Inventory service is unavailable' },
      { status: 503 },
    );
  }
}
