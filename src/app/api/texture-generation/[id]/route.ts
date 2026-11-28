import { after, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireSession, unauthorizedResponse } from '@/lib/require-session';
import {
  findAiTextureJob,
  publicAiTextureJob,
} from '@/lib/textures/ai-texture-jobs';
import { pollAiTextureJob } from '@/lib/textures/poll-ai-texture-jobs';
import { aiPreviewSettingsSchema } from '@/lib/textures/ai-preview-settings';
import { getDb } from '@/db';
import { textureGeneration } from '@/db/schema';
import { and, eq } from 'drizzle-orm';
import { retryTextureStorage } from '@/lib/textures/retry-texture-storage';

export const maxDuration = 300;

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireSession(request);
  if (!session) return unauthorizedResponse();
  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success)
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  const job = await findAiTextureJob(id, session.user.id);
  if (!job)
    return NextResponse.json(
      { error: 'Generation not found.' },
      { status: 404 }
    );
  after(() => pollAiTextureJob(job.id));
  return NextResponse.json(publicAiTextureJob(job), {
    headers: { 'Cache-Control': 'private, no-store' },
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireSession(request);
  if (!session) return unauthorizedResponse();
  if (request.headers.get('origin') !== new URL(request.url).origin)
    return Response.json({ error: 'Invalid request origin.' }, { status: 403 });
  const { id } = await context.params;
  if (!z.uuid().safeParse(id).success)
    return Response.json({ error: 'Invalid request.' }, { status: 400 });
  const parsed = aiPreviewSettingsSchema.safeParse(await request.json());
  if (!parsed.success)
    return Response.json(
      { error: 'Invalid preview settings.' },
      { status: 400 }
    );
  const db = await getDb();
  const [saved] = await retryTextureStorage(() =>
    db
      .update(textureGeneration)
      .set({ previewSettings: parsed.data })
      .where(
        and(
          eq(textureGeneration.id, id),
          eq(textureGeneration.userId, session.user.id),
          eq(textureGeneration.status, 'completed')
        )
      )
      .returning({ id: textureGeneration.id })
  );
  return saved
    ? Response.json({ saved: true })
    : Response.json({ error: 'Material not found.' }, { status: 404 });
}
