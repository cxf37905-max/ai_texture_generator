import { warn } from '@/operations/observe';
import 'server-only';
import { createHash } from 'node:crypto';
import { and, eq, isNull, inArray } from 'drizzle-orm';
import { lockUserCredits } from '@/credits/credit-lock';
import {
  chargeGenerationCredits,
  settleGenerationCredits,
} from '@/credits/generation-credits';
import { getDb } from '@/db';
import { textureGeneration } from '@/db/schema';
import { aiTextureCost, requireFalKey } from './ai-texture-config';
import {
  readFalTexture,
  prepareFalTexture,
  submitFalTexture,
  isTerminalFalFailure,
} from './fal-texture-provider';
import type { aiTextureInputSchema } from './ai-texture-input';
import type { z } from 'zod';
import type { AiTextureMaps } from './ai-texture-types';
import { aiTextureStorage, archiveAiTextureMaps } from './ai-texture-storage';
import { retryTextureStorage } from './retry-texture-storage';
import { retryTexturePreparation } from './retry-texture-preparation';
import { falTextureWebhookUrl } from './fal-texture-webhook-url';
import { DuplicateAiTextureError } from './duplicate-ai-texture-error';
import { UnsafeTextureOutputError } from './fal-texture-failure';
import { screenTexturePrompt, recordTextureOutput } from './texture-safety';

type GenerationRecord = typeof textureGeneration.$inferSelect;

function textureRequestHash(
  input: z.infer<typeof aiTextureInputSchema>,
  fileBytes?: Uint8Array
) {
  const hash = createHash('sha256').update(JSON.stringify(input));
  if (fileBytes) hash.update(fileBytes);
  return hash.digest('hex');
}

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
    resolution: job.resolution,
    prompt: job.prompt,
    createdAt: job.createdAt.toISOString(),
    previewSettings: job.previewSettings,
    ...(job.status === 'completed' && job.storedMaps
      ? { mapKeys: Object.keys(job.storedMaps) }
      : {}),
    error: job.error,
  };
}

// 只由通过平台验签和本地任务口令校验的结果回调调用。
export async function receiveFalTextureCallback(
  id: string,
  requestId: string,
  failed: boolean
) {
  const db = await getDb();
  const [job] = await db
    .select()
    .from(textureGeneration)
    .where(eq(textureGeneration.id, id))
    .limit(1);
  if (!job) return null;
  if (job.requestId && job.requestId !== requestId)
    throw new Error(`平台任务编号不一致：${id}`);
  if (!['submitting', 'queued'].includes(job.status)) return job;
  const [bound] = await db
    .update(textureGeneration)
    .set({ requestId, status: 'queued', updatedAt: new Date() })
    .where(
      and(
        eq(textureGeneration.id, id),
        eq(textureGeneration.status, 'submitting'),
        isNull(textureGeneration.requestId)
      )
    )
    .returning();
  const current = bound ?? job;
  return failed ? refundFailedJob(current) : current;
}

async function refundFailedJob(job: GenerationRecord) {
  const platformRequestId = job.requestId;
  if (!platformRequestId)
    throw new Error(`拒绝没有平台任务编号的失败退款：${job.id}`);
  const db = await getDb();
  return db.transaction(async (tx) => {
    const [failed] = await tx
      .update(textureGeneration)
      .set({
        status: 'failed',
        error:
          'Generation failed. Please try again later. Your credit charge has been reversed.',
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(textureGeneration.id, job.id),
          eq(textureGeneration.userId, job.userId),
          eq(textureGeneration.requestId, platformRequestId),
          eq(textureGeneration.status, 'queued')
        )
      )
      .returning();
    if (!failed) return (await findAiTextureJob(job.id, job.userId))!;
    await settleGenerationCredits({
      userId: job.userId,
      taskId: job.id,
      status: 'failed',
      description: `AI texture generation failed: ${job.id}`,
      transaction: tx,
    });
    return failed;
  });
}

export async function createAiTextureJob(
  userId: string,
  input: z.infer<typeof aiTextureInputSchema>,
  file?: File,
  allowDuplicate = false
) {
  let screening: Promise<string> | undefined;
  const preparation = await retryTexturePreparation(async () => {
    requireFalKey();
    aiTextureStorage();
    const fileBytes = file
      ? new Uint8Array(await file.arrayBuffer())
      : undefined;
    const inputHash = textureRequestHash(input, fileBytes);
    const db = await getDb();
    const previous = await findAiTextureJob(input.id, userId);
    if (previous) {
      if (previous.inputHash !== inputHash)
        throw new Error(
          'The generation request does not match the original request.'
        );
      return {
        db,
        existing: previous,
        created: null,
        payload: null,
        webhookUrl: null,
      };
    }
    const webhookUrl = falTextureWebhookUrl(input.id);
    screening ??= screenTexturePrompt(input.id, input.prompt);
    const scanId = await screening;
    const payload = await prepareFalTexture(
      input.method,
      input.prompt,
      file,
      input.resolution
    );
    const created = await db.transaction(async (tx) => {
      // 同一账号的检查和创建排队执行，防止两个页面同时绕过重复提醒。
      await lockUserCredits(tx, userId);
      if (!allowDuplicate) {
        const pending = await tx
          .select()
          .from(textureGeneration)
          .where(
            and(
              eq(textureGeneration.userId, userId),
              eq(textureGeneration.method, input.method),
              eq(textureGeneration.category, input.category),
              eq(textureGeneration.prompt, input.prompt),
              inArray(textureGeneration.status, [
                'submitting',
                'queued',
                'saving',
              ])
            )
          );
        const duplicate = pending.find(
          (job) =>
            job.id !== input.id &&
            job.inputHash ===
              textureRequestHash({ ...input, id: job.id }, fileBytes)
        );
        if (duplicate) throw new DuplicateAiTextureError(duplicate.id);
      }
      const [job] = await tx
        .insert(textureGeneration)
        .values({
          ...input,
          userId,
          inputHash,
          credits: aiTextureCost(input.method, input.resolution),
          status: 'submitting',
        })
        .onConflictDoNothing()
        .returning();
      if (!job) return null;
      await chargeGenerationCredits({
        userId,
        taskId: job.id,
        credits: aiTextureCost(input.method, input.resolution),
        description: `AI texture generation: ${input.method} (${job.id}) [${scanId}]`,
        transaction: tx,
      });
      return job;
    });
    if (!created) {
      const existing = await findAiTextureJob(input.id, userId);
      if (!existing || existing.inputHash !== inputHash)
        throw new Error(
          'The generation request does not match the original request.'
        );
      return { db, existing, created: null, payload: null, webhookUrl: null };
    }
    return { db, existing: null, created, payload, webhookUrl };
  });
  if (preparation.existing) return preparation.existing;
  const { db, created, payload, webhookUrl } = preparation;
  if (!created || !payload || !webhookUrl)
    throw new Error('生成准备没有返回完整任务');
  let requestId: string;
  try {
    requestId = await submitFalTexture(input.method, payload, webhookUrl);
  } catch (error) {
    warn('生成提交回执不确定，请检查平台记录，未重新提交。');
    console.error('材质生成提交失败', {
      id: created.id,
      type: error instanceof Error ? error.name : 'unknown',
    });
    // 请求已经发出，但回执不确定：保留扣分与任务，只等待平台回调，绝不重发。
    return created;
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
    } else return job;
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
    if (error instanceof UnsafeTextureOutputError) {
      await recordTextureOutput(job.id, job.requestId, 'blocked');
      return refundFailedJob(job);
    }
    if (isTerminalFalFailure(error)) return refundFailedJob(job);
    throw new Error(
      'Unable to check generation progress. Please retry this request.'
    );
  }
  if (!maps) return job;
  await recordTextureOutput(job.id, job.requestId, 'returned');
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
