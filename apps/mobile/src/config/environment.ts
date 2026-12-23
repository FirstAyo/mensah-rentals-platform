const fallbackApiUrl = 'http://127.0.0.1:4000';

function plainHttpOrigin(value: string): string {
  const url = new URL(value);
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  ) {
    throw new Error('EXPO_PUBLIC_API_URL must be a plain HTTP(S) origin.');
  }
  return url.origin;
}

export const mobileEnvironment = {
  apiUrl: plainHttpOrigin(
    process.env.EXPO_PUBLIC_API_URL?.trim() || fallbackApiUrl,
  ),
  clientHeader: 'mobile-v1',
} as const;

export function publicMediaUrl(path: string): string {
  if (!path.startsWith('/media/')) {
    throw new Error('The API returned an unsafe public media path.');
  }
  return `${mobileEnvironment.apiUrl}${path}`;
}
