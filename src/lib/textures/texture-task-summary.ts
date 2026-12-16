import 'server-only';
import { and, asc, count, eq, inArray } from 'drizzle-orm';
import { getDb } from '@/db';
import { textureGeneration } from '@/db/schema';

export async function readTextureTaskSummary(userId: string) {
  const db = await getDb();
  const [pending, completed] = await Promise.all([
    db
      .select({ id: textureGeneration.id })
      .from(textureGeneration)
      .where(
        and(
          eq(textureGeneration.userId, userId),
          inArray(textureGeneration.status, ['submitting', 'queued', 'saving'])
        )
      )
      .orderBy(asc(textureGeneration.nextCheckAt), asc(textureGeneration.id)),
    db
      .select({ count: count() })
      .from(textureGeneration)
      .where(
        and(
          eq(textureGeneration.userId, userId),
          eq(textureGeneration.status, 'completed')
        )
      ),
  ]);
  return {
    ids: pending.map(({ id }) => id),
    completedCount: completed[0]?.count ?? 0,
  };
}
