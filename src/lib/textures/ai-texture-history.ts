import 'server-only';
import { and, desc, eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { textureGeneration } from '@/db/schema';
import type { AiTextureMethod } from './ai-texture-types';
import { publicAiTextureJob } from './ai-texture-jobs';

export async function latestAiTextureJobs(
  userId: string,
  method: AiTextureMethod
) {
  const db = await getDb();
  const scope = and(
    eq(textureGeneration.userId, userId),
    eq(textureGeneration.method, method)
  );
  const [latest, active] = await Promise.all([
    db
      .select()
      .from(textureGeneration)
      .where(and(scope, eq(textureGeneration.status, 'completed')))
      .orderBy(desc(textureGeneration.createdAt), desc(textureGeneration.id))
      .limit(1),
    db
      .select()
      .from(textureGeneration)
      .where(scope)
      .orderBy(desc(textureGeneration.createdAt), desc(textureGeneration.id))
      .limit(1),
  ]);
  return {
    latest: latest[0] ? publicAiTextureJob(latest[0]) : null,
    active: active[0] ? publicAiTextureJob(active[0]) : null,
  };
}

export async function listAiTextureHistory(userId: string, page: number) {
  const db = await getDb();
  const records = await db
    .select()
    .from(textureGeneration)
    .where(eq(textureGeneration.userId, userId))
    .orderBy(desc(textureGeneration.createdAt), desc(textureGeneration.id))
    .limit(25)
    .offset((page - 1) * 24);
  return {
    items: records.slice(0, 24).map(publicAiTextureJob),
    hasMore: records.length > 24,
  };
}
