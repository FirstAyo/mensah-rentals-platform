import {
  getAdminOrigin,
  getApiInternalUrl,
  getStaffSessionCookieName,
} from './auth-config';

const id = /^c[a-z0-9]{20,32}$/i;
function resolveRoute(method: string, parts: string[]): string | null {
  const [area, record, action] = parts;
  if (parts.length > 3 || !area) return null;
  if (area === 'invitations') {
    if (parts.length === 1 && ['GET', 'POST'].includes(method))
      return method === 'GET'
        ? '/admin/team/invitations/list'
        : '/admin/team/invitations';
    if (
      parts.length === 3 &&
      record &&
      id.test(record) &&
      method === 'POST' &&
      ['resend', 'cancel'].includes(action ?? '')
    )
      return `/admin/team/invitations/${record}/${action}`;
  }
  if (area === 'roles') {
    if (parts.length === 1 && ['GET', 'POST'].includes(method))
      return '/admin/roles';
    if (record && id.test(record)) {
      if (parts.length === 2 && method === 'GET')
        return `/admin/roles/${record}`;
      if (parts.length === 3 && action === 'permissions' && method === 'PUT')
        return `/admin/roles/${record}/permissions`;
    }
  }
  if (area === 'permissions' && parts.length === 1 && method === 'GET')
    return '/admin/permissions';
  if (id.test(area) && parts.length === 2) {
    if (method === 'PUT' && record === 'roles')
      return `/admin/users/${area}/roles`;
    if (method === 'GET' && record === 'activity')
      return `/admin/team/${area}/activity`;
    if (method === 'PATCH' && record === 'profile')
      return `/admin/team/${area}/profile`;
    if (
      method === 'POST' &&
      ['disable', 'reactivate', 'revoke-sessions', 'recover'].includes(
        record ?? '',
      )
    )
      return `/admin/team/${area}/${record}`;
  }
  return null;
}

const noStore = {
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
};
export async function proxyTeam(
  request: Request,
  parts: string[],
  fetcher: typeof fetch = fetch,
) {
  const url = resolveRoute(request.method, parts);
  if (!url)
    return Response.json(
      { message: 'Not found' },
      { status: 404, headers: noStore },
    );
  const name = getStaffSessionCookieName();
  const cookie = request.headers
    .get('cookie')
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`));
  if (!cookie)
    return Response.json(
      { message: 'Sign in required' },
      { status: 401, headers: noStore },
    );
  const headers = new Headers({ Cookie: cookie });
  let body: string | undefined;
  if (request.method !== 'GET') {
    if (request.headers.get('origin') !== getAdminOrigin())
      return Response.json(
        { message: 'Request origin is not allowed' },
        { status: 403, headers: noStore },
      );
    if (
      request.headers.get('content-type')?.split(';')[0]?.trim() !==
      'application/json'
    )
      return Response.json(
        { message: 'JSON body is required' },
        { status: 415, headers: noStore },
      );
    const reader = request.body?.getReader();
    const decoder = new TextDecoder();
    let size = 0;
    body = '';
    if (reader) {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 16_384) {
          await reader.cancel();
          return Response.json(
            { message: 'Request body is too large' },
            { status: 413, headers: noStore },
          );
        }
        body += decoder.decode(value, { stream: true });
      }
      body += decoder.decode();
    }
    headers.set('Content-Type', 'application/json');
    headers.set('Origin', getAdminOrigin());
  }
  try {
    const result = await fetcher(`${getApiInternalUrl()}${url}`, {
      method: request.method,
      cache: 'no-store',
      redirect: 'error',
      headers,
      body,
    });
    return new Response(result.body, {
      status: result.status,
      headers: { ...noStore, 'Content-Type': 'application/json' },
    });
  } catch {
    return Response.json(
      { message: 'Team service is unavailable' },
      { status: 503, headers: noStore },
    );
  }
}
