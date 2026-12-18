import { describe, expect, it, vi } from 'vitest';
import { proxyTeam } from './team-proxy';

const origin = 'http://localhost:3001';
const member = 'ck12345678901234567890123';
const request = (
  path: string,
  method = 'GET',
  options: { origin?: string; cookie?: string; body?: string } = {},
) =>
  new Request(`${origin}/api/team/${path}`, {
    method,
    headers: {
      ...(options.cookie ? { Cookie: options.cookie } : {}),
      ...(options.origin ? { Origin: options.origin } : {}),
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: options.body,
  });

describe('Team BFF privacy', () => {
  it('allows fixed read routes and forwards only the staff cookie', async () => {
    const fetcher = vi.fn(async () => Response.json({ items: [] }));
    const result = await proxyTeam(
      request('invitations', 'GET', {
        cookie: 'other=sensitive; mensah_staff_session=opaque',
      }),
      ['invitations'],
      fetcher,
    );
    expect(result.headers.get('Cache-Control')).toBe('private, no-store');
    expect(fetcher).toHaveBeenCalledWith(
      expect.stringMatching(/\/admin\/team\/invitations\/list$/),
      expect.objectContaining({
        cache: 'no-store',
        redirect: 'error',
        headers: expect.any(Headers),
      }),
    );
    const [, options] = fetcher.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(new Headers(options.headers).get('Cookie')).toBe(
      'mensah_staff_session=opaque',
    );
  });
  it('blocks unlisted paths, other origins and oversized requests before forwarding', async () => {
    const fetcher = vi.fn(async () => new Response());
    const cookie = 'mensah_staff_session=opaque';
    expect(
      (
        await proxyTeam(
          request('roles/invalid/permissions', 'PUT', {
            cookie,
            origin,
            body: '{}',
          }),
          ['roles', 'invalid', 'permissions'],
          fetcher,
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await proxyTeam(
          request(`${member}/disable`, 'POST', {
            cookie,
            origin: 'http://elsewhere.test',
            body: '{}',
          }),
          [member, 'disable'],
          fetcher,
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await proxyTeam(
          request(`${member}/disable`, 'POST', {
            cookie,
            origin,
            body: `"${'x'.repeat(17000)}"`,
          }),
          [member, 'disable'],
          fetcher,
        )
      ).status,
    ).toBe(413);
    expect(fetcher).not.toHaveBeenCalled();
  });
});
