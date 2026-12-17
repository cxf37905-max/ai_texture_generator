import { warn } from '@/operations/observe';
import 'server-only';
import { and, asc, eq, inArray, lte, or, isNull } from 'drizzle-orm';
import { getDb } from '@/db';
import { textureGeneration } from '@/db/schema';
import { refreshAiTextureJob } from './ai-texture-jobs';

export async function pollAiTextureJob(id: string) {
  const db = await getDb();
  const now = new Date();
  const [claimed] = await db
    .update(textureGeneration)
    .set({ leaseUntil: new Date(now.getTime() + 270000) })
    .where(
      and(
        eq(textureGeneration.id, id),
        inArray(textureGeneration.status, ['submitting', 'queued', 'saving']),
        lte(textureGeneration.nextCheckAt, now),
        or(
          isNull(textureGeneration.leaseUntil),
          lte(textureGeneration.leaseUntil, now)
        )
      )
    )
    .returning();
  if (!claimed) return;
  try {
    await refreshAiTextureJob(claimed);
  } catch (error) {
    // 留下原任务和贴图地址，下次只重查状态或重存文件。
    warn(
      claimed.status === 'saving'
        ? '生成结果保存异常，保留任务等待恢复。'
        : '生成进度同步异常，保留任务等待恢复。'
    );
    console.error('同步材质任务失败，保留任务等待恢复', {
      id,
      type: error instanceof Error ? error.name : 'unknown',
    });
  } finally {
    await db
      .update(textureGeneration)
      .set({ leaseUntil: null, nextCheckAt: new Date(Date.now() + 5000) })
      .where(
        and(
          eq(textureGeneration.id, id),
          eq(textureGeneration.leaseUntil, claimed.leaseUntil!)
        )
      );
  }
}

export async function pollPendingAiTextures() {
  const stopStartingAt = Date.now() + 90000;
  const db = await getDb();
  const now = new Date();
  const pending = await db
    .select({ id: textureGeneration.id })
    .from(textureGeneration)
    .where(
      and(
        inArray(textureGeneration.status, ['submitting', 'queued', 'saving']),
        lte(textureGeneration.nextCheckAt, now),
        or(
          isNull(textureGeneration.leaseUntil),
          lte(textureGeneration.leaseUntil, now)
        )
      )
    )
    .orderBy(asc(textureGeneration.nextCheckAt))
    .limit(20);
  // 两个同时进行，避免后台瞬间下载太多大图。
  for (
    let offset = 0;
    offset < pending.length && Date.now() < stopStartingAt;
    offset += 2
  )
    await Promise.all(
      pending.slice(offset, offset + 2).map(({ id }) => pollAiTextureJob(id))
    );
  return pending.length;
}
