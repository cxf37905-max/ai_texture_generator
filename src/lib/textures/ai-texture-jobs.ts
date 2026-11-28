import 'server-only';
import { createHash } from 'node:crypto';
import { and, eq, sql } from 'drizzle-orm';
import { addCredits, consumeCredits } from '@/credits/credits';
import { CREDIT_TRANSACTION_TYPE } from '@/credits/types';
import { getDb } from '@/db';
import { textureGeneration } from '@/db/schema';
import { aiTextureCost, requireFalKey } from './ai-texture-config';
import {
  readFalTexture,
  submitFalTexture,
  isTerminalFalFailure,
} from './fal-texture-provider';
import type { aiTextureInputSchema } from './ai-texture-input';
import type { z } from 'zod';
import type { AiTextureMaps } from './ai-texture-types';
import { aiTextureStorage, archiveAiTextureMaps } from './ai-texture-storage';
import { retryTextureStorage } from './retry-texture-storage';

type GenerationRecord = typeof textureGeneration.$inferSelect;

export async function findAiTextureJob(id: string, userId: string) {
  const db = await getDb();
  const [job] = await db
    .select()
    .from(textureGeneration)
    .where(
      and(eq(textureGeneration.id, id), eq(textureGeneration.userId, userId))
    )
    .limit(1);
  return job;
}

export function publicAiTextureJob(job: GenerationRecord) {
  return {
    id: job.id,
    status: job.status,
    credits: job.credits,
    category: job.category,
    method: job.method,
    prompt: job.prompt,
    createdAt: job.createdAt.toISOString(),
    previewSettings: job.previewSettings,
    error: job.error,
  };
}

async function refundFailedJob(job: GenerationRecord) {
  const db = await getDb();
  return db.transaction(async (tx) => {
    const [failed] = await tx
      .update(textureGeneration)
      .set({
        status: 'failed',
        error:
          'Generation failed. Please try again later. Your credits have been returned.',
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(textureGeneration.id, job.id),
          eq(textureGeneration.userId, job.userId),
          sql`${textureGeneration.status} in ('submitting', 'queued')`
        )
      )
      .returning();
    if (!failed) return (await findAiTextureJob(job.id, job.userId))!;
    await addCredits({
      userId: job.userId,
      amount: job.credits,
      type: CREDIT_TRANSACTION_TYPE.REFUND,
      description: `AI texture generation failed: ${job.id}`,
      idempotencyKey: `texture-refund:${job.id}`,
      transaction: tx,
    });
    return failed;
  });
}

export async function createAiTextureJob(
  userId: string,
  input: z.infer<typeof aiTextureInputSchema>,
  file?: File
) {
  requireFalKey();
  aiTextureStorage();
  const cost = aiTextureCost(input.method);
  const hash = createHash('sha256').update(JSON.stringify(input));
  if (file) hash.update(new Uint8Array(await file.arrayBuffer()));
  const inputHash = hash.digest('hex');
  const db = await getDb();
  const created = await db.transaction(async (tx) => {
    const [job] = await tx
      .insert(textureGeneration)
      .values({
        ...input,
        userId,
        inputHash,
        credits: cost,
        status: 'submitting',
      })
      .onConflictDoNothing()
      .returning();
    if (!job) return null;
    await consumeCredits({
      userId,
      amount: cost,
      description: `AI texture generation: ${input.method} (${job.id})`,
      transaction: tx,
      idempotencyKey: `texture-charge:${job.id}`,
    });
    return job;
  });
  if (!created) {
    const existing = await findAiTextureJob(input.id, userId);
    if (!existing || existing.inputHash !== inputHash)
      throw new Error(
        'The generation request does not match the original request.'
      );
    return existing;
  }
  let requestId: string;
  try {
    requestId = await submitFalTexture(input.method, input.prompt, file);
  } catch (error) {
    console.error('材质生成提交失败', {
      id: created.id,
      type: error instanceof Error ? error.name : 'unknown',
    });
    return refundFailedJob(created);
  }
  // 从这里开始只重试自有存储，绝不重新提交付费生成。
  try {
    const [queued] = await retryTextureStorage(() =>
      db
        .update(textureGeneration)
        .set({ requestId, status: 'queued', updatedAt: new Date() })
        .where(
          and(
            eq(textureGeneration.id, created.id),
            eq(textureGeneration.status, 'submitting')
          )
        )
        .returning()
    );
    return queued ?? (await findAiTextureJob(created.id, userId))!;
  } catch (error) {
    await retryTextureStorage(async () => {
      const saved = await aiTextureStorage().putObject(
        `generations/${created.id}/receipt.json`,
        JSON.stringify({ requestId }),
        'application/json'
      );
      if (!saved.ok)
        throw new Error(`保存生成回执失败：${created.id}/${saved.status}`);
    });
    console.error('生成回执已备份，等待恢复数据库', { id: created.id });
    return { ...created, status: 'queued' as const, requestId };
  }
}

export async function refreshAiTextureJob(
  job: GenerationRecord
): Promise<GenerationRecord> {
  if (job.status === 'submitting') {
    if (Date.now() - job.createdAt.getTime() <= 5 * 60 * 1000) return job;
    const receipt = await aiTextureStorage().getObjectJSON<{
      requestId: string;
    }>(`generations/${job.id}/receipt.json`);
    if (receipt?.requestId) {
      const db = await getDb();
      const [restored] = await db
        .update(textureGeneration)
        .set({
          requestId: receipt.requestId,
          status: 'queued',
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(textureGeneration.id, job.id),
            eq(textureGeneration.status, 'submitting')
          )
        )
        .returning();
      return restored ?? job;
    } else return refundFailedJob(job);
  }
  if (job.status === 'saving' && job.maps) {
    const storedMaps = await archiveAiTextureMaps(job.id, job.maps);
    const db = await getDb();
    const [completed] = await retryTextureStorage(() =>
      db
        .update(textureGeneration)
        .set({
          storedMaps,
          status: 'completed',
          completedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(textureGeneration.id, job.id),
            eq(textureGeneration.status, 'saving')
          )
        )
        .returning()
    );
    return completed ?? (await findAiTextureJob(job.id, job.userId))!;
  }
  if (job.status !== 'queued' || !job.requestId) return job;
  let maps: AiTextureMaps | null;
  try {
    maps = await readFalTexture(job.method, job.requestId);
  } catch (error) {
    if (
      isTerminalFalFailure(error) ||
      (error instanceof Error && error.name === 'ZodError') ||
      (error instanceof Error && error.message.startsWith('生成结果缺少贴图'))
    )
      return refundFailedJob(job);
    throw new Error(
      'Unable to check generation progress. Please retry this request.'
    );
  }
  if (!maps) return job;
  const db = await getDb();
  const [saving] = await retryTextureStorage(() =>
    db
      .update(textureGeneration)
      .set({ status: 'saving', maps, updatedAt: new Date() })
      .where(
        and(
          eq(textureGeneration.id, job.id),
          eq(textureGeneration.status, 'queued')
        )
      )
      .returning()
  );
  return saving
    ? refreshAiTextureJob(saving)
    : (await findAiTextureJob(job.id, job.userId))!;
}
