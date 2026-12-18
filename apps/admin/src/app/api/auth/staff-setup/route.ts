import {
  adminMutationOrigin,
  privateHeaders,
  safeApiUrl,
  validateMutation,
} from '@/lib/phase18-proxy-shared';

export async function POST(request: Request) {
  const denied = validateMutation(request);
  if (denied) return denied;
  const reader = request.body?.getReader();
  const decoder = new TextDecoder();
  let body = '';
  let size = 0;
  try {
    if (reader) {
      for (;;) {
        const next = await reader.read();
        if (next.done) break;
        size += next.value.byteLength;
        if (size > 4096) {
          await reader.cancel();
          return Response.json(
            { message: 'Request body is too large' },
            { headers: privateHeaders(), status: 413 },
          );
        }
        body += decoder.decode(next.value, { stream: true });
      }
      body += decoder.decode();
    }
    const upstream = await fetch(safeApiUrl('/auth/staff-setup'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: adminMutationOrigin(),
      },
      body,
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(15_000),
    });
    if (upstream.status === 204)
      return new Response(null, { headers: privateHeaders(), status: 204 });
    await upstream.body?.cancel();
    if (upstream.status === 429)
      return Response.json(
        { message: 'Too many attempts. Please wait and try again.' },
        { headers: privateHeaders(), status: 429 },
      );
    if (upstream.status === 400)
      return Response.json(
        { message: 'The setup link is invalid, expired, or already used.' },
        { headers: privateHeaders(), status: 400 },
      );
  } catch {
    // Do not log a request body or an authentication capability.
  }
  return Response.json(
    { message: 'The staff setup service is temporarily unavailable.' },
    { headers: privateHeaders(), status: 503 },
  );
}
