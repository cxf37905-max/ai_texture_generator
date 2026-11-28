import { z } from 'zod';
import { requireSession, unauthorizedResponse } from '@/lib/require-session';
import { findAiTextureJob } from '@/lib/textures/ai-texture-jobs';
import { readStoredAiTexture } from '@/lib/textures/ai-texture-storage';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireSession(request);
  if (!session) return unauthorizedResponse();
  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success)
    return Response.json({ error: 'Invalid material.' }, { status: 400 });
  const job = await findAiTextureJob(id, session.user.id);
  if (job?.status !== 'completed' || !job.storedMaps)
    return Response.json({ error: 'Material not found.' }, { status: 404 });
  const thumbnail = await readStoredAiTexture(
    `generations/${id}/thumbnail.webp`
  );
  if (!thumbnail?.ok)
    return Response.json({ error: 'Thumbnail not found.' }, { status: 404 });
  return new Response(thumbnail.body, {
    headers: {
      'Content-Type': 'image/webp',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
