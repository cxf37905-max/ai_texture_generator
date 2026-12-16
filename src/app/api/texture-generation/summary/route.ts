import { after } from 'next/server';
import { requireSession, unauthorizedResponse } from '@/lib/require-session';
import { readTextureTaskSummary } from '@/lib/textures/texture-task-summary';
import { pollAiTextureJob } from '@/lib/textures/poll-ai-texture-jobs';

export const maxDuration = 300;

export async function GET(request: Request) {
  const session = await requireSession(request);
  if (!session) return unauthorizedResponse();
  const summary = await readTextureTaskSummary(session.user.id);
  if (summary.ids.length)
    after(async () => {
      const stopStartingAt = Date.now() + 90000;
      for (
        let offset = 0;
        offset < summary.ids.length && Date.now() < stopStartingAt;
        offset += 2
      )
        await Promise.all(
          summary.ids
            .slice(offset, offset + 2)
            .map((id) => pollAiTextureJob(id))
        );
    });
  return Response.json(summary, {
    headers: { 'Cache-Control': 'private, no-store' },
  });
}
