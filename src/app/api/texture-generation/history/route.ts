import { requireSession, unauthorizedResponse } from '@/lib/require-session';
import { listAiTextureHistory } from '@/lib/textures/ai-texture-history';
import { after } from 'next/server';
import { isAiTexturePending } from '@/lib/textures/ai-texture-types';
import { pollAiTextureJob } from '@/lib/textures/poll-ai-texture-jobs';

export const maxDuration = 300;

export async function GET(request: Request) {
  const session = await requireSession(request);
  if (!session) return unauthorizedResponse();
  const page = Number(new URL(request.url).searchParams.get('page') ?? 1);
  if (!Number.isInteger(page) || page < 1 || page > 10000)
    return Response.json({ error: 'Invalid page.' }, { status: 400 });
  const history = await listAiTextureHistory(session.user.id, page);
  const pending = history.items.filter(isAiTexturePending);
  if (pending.length)
    after(async () => {
      const stopStartingAt = Date.now() + 90000;
      // 只查询当前用户这一页的原任务，沿用已有的防重复查询保护，不重新生成。
      for (
        let offset = 0;
        offset < pending.length && Date.now() < stopStartingAt;
        offset += 2
      )
        await Promise.all(
          pending
            .slice(offset, offset + 2)
            .map((job) => pollAiTextureJob(job.id))
        );
    });
  return Response.json(history, {
    headers: { 'Cache-Control': 'private, no-store' },
  });
}
