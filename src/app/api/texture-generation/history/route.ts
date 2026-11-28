import { requireSession, unauthorizedResponse } from '@/lib/require-session';
import { listAiTextureHistory } from '@/lib/textures/ai-texture-history';

export async function GET(request: Request) {
  const session = await requireSession(request);
  if (!session) return unauthorizedResponse();
  const page = Number(new URL(request.url).searchParams.get('page') ?? 1);
  if (!Number.isInteger(page) || page < 1 || page > 10000)
    return Response.json({ error: 'Invalid page.' }, { status: 400 });
  return Response.json(await listAiTextureHistory(session.user.id, page), {
    headers: { 'Cache-Control': 'private, no-store' },
  });
}
