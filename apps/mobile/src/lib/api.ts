import { mobileEnvironment } from '../config/environment';

type ApiRequestInit = RequestInit & { body?: string };

export class MobileApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'MobileApiError';
  }
}

export async function apiRequest<T>(
  path: string,
  init: ApiRequestInit = {},
): Promise<{ body: T; response: Response }> {
  if (!path.startsWith('/public/')) {
    throw new Error('The mobile client can only call public API routes.');
  }
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  headers.set('x-mensah-client', mobileEnvironment.clientHeader);
  if (init.body !== undefined) headers.set('Content-Type', 'application/json');

  const response = await fetch(`${mobileEnvironment.apiUrl}${path}`, {
    ...init,
    headers,
  });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message =
      body &&
      typeof body === 'object' &&
      'message' in body &&
      typeof body.message === 'string'
        ? body.message
        : 'Mensah Rentals could not complete this request.';
    throw new MobileApiError(message, response.status);
  }
  return { body: body as T, response };
}
