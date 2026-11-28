import { after } from 'next/server';
import { requireSession, unauthorizedResponse } from '@/lib/require-session';
import {
  aiTextureMethodSchema,
  isAiTexturePending,
} from '@/lib/textures/ai-texture-types';
import { latestAiTextureJobs } from '@/lib/textures/ai-texture-history';
import { pollAiTextureJob } from '@/lib/textures/poll-ai-texture-jobs';

export const maxDuration = 300;

export async function GET(request: Request) {
  const session = await requireSession(request);
  if (!session) return unauthorizedResponse();
  const method = aiTextureMethodSchema.safeParse(
    new URL(request.url).searchParams.get('method')
  );
  if (!method.success)
    return Response.json(
      { error: 'Invalid generation method.' },
      { status: 400 }
    );
  const jobs = await latestAiTextureJobs(session.user.id, method.data);
  if (isAiTexturePending(jobs.active))
    after(() => pollAiTextureJob(jobs.active!.id));
  return Response.json(jobs, {
    headers: { 'Cache-Control': 'private, no-store' },
  });
}
