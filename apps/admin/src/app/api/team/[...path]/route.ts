import { proxyTeam } from '@/lib/team-proxy';

async function handler(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  return proxyTeam(request, (await params).path);
}

export { handler as GET, handler as POST, handler as PATCH, handler as PUT };
