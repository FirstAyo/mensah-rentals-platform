import 'server-only';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { getApiInternalUrl, getStaffSessionCookieName } from './auth-config';

export async function fetchTeam(
  resource: { memberId: string } | URLSearchParams,
) {
  const path =
    resource instanceof URLSearchParams
      ? `?${resource}`
      : `/${encodeURIComponent(resource.memberId)}`;
  const cookie = (await cookies()).get(getStaffSessionCookieName());
  const response = await fetch(`${getApiInternalUrl()}/admin/team${path}`, {
    cache: 'no-store',
    headers: cookie ? { Cookie: `${cookie.name}=${cookie.value}` } : {},
  });
  if (response.status === 401) redirect('/login');
  if (response.status === 403) redirect('/forbidden');
  return response;
}
