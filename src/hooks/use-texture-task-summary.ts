'use client';

import useSWR, { mutate } from 'swr';
import { z } from 'zod';
import {
  isAiTexturePending,
  type AiTextureJob,
} from '@/lib/textures/ai-texture-types';

const summarySchema = z.object({
  ids: z.array(z.string()),
  completedCount: z.number().int().nonnegative(),
});
type TextureTaskSummary = z.infer<typeof summarySchema>;
// 仅记录当前浏览器尚未收到回执的提交，防止查询比提交先返回时丢失角标。
const submitting = new Map<string, Set<string>>();
const summaryKey = (owner: string) =>
  ['/api/texture-generation/summary', owner] as const;

export function beginTextureSubmission(owner: string, id: string) {
  const ids = submitting.get(owner) ?? new Set<string>();
  ids.add(id);
  submitting.set(owner, ids);
  void mutate<TextureTaskSummary>(
    summaryKey(owner),
    (previous) => ({
      ids: [...new Set([...(previous?.ids ?? []), id])],
      completedCount: previous?.completedCount ?? 0,
    }),
    { revalidate: false }
  );
}

export function settleTextureSubmission(
  owner: string,
  id: string,
  job?: AiTextureJob
) {
  const inFlight = submitting.get(owner);
  inFlight?.delete(id);
  if (!inFlight?.size) submitting.delete(owner);
  void mutate<TextureTaskSummary>(
    summaryKey(owner),
    (previous) => ({
      ids: [
        ...new Set([
          ...(previous?.ids ?? []).filter((pendingId) => pendingId !== id),
          ...(job && isAiTexturePending(job) ? [job.id] : []),
        ]),
      ],
      completedCount: previous?.completedCount ?? 0,
    }),
    { revalidate: false }
  );
}

export function useTextureTaskSummary(owner: string) {
  const summary = useSWR<TextureTaskSummary>(
    summaryKey(owner),
    async ([url, userId]: readonly [string, string]) => {
      const response = await fetch(url);
      if (!response.ok)
        throw new Error(
          `Unable to load generation status (${response.status}).`
        );
      const records = summarySchema.parse(await response.json());
      return {
        ...records,
        ids: [...new Set([...records.ids, ...(submitting.get(userId) ?? [])])],
      };
    },
    { refreshInterval: (records) => (records?.ids.length ? 3000 : 15000) }
  );
  const seenKey = `texture-results-seen:v1:${owner}`;
  const seen = useSWR(seenKey, () => {
    const saved = Number(localStorage.getItem(seenKey) ?? 0);
    return Number.isSafeInteger(saved) && saved >= 0 ? saved : 0;
  });
  const count = summary.data?.ids.length ?? 0;
  const hasUnread =
    count === 0 &&
    seen.data !== undefined &&
    (summary.data?.completedCount ?? 0) > seen.data;

  async function markViewed() {
    const records = summary.data ?? (await summary.mutate());
    if (!records?.completedCount) return;
    // 先清当前角标，再持久保存；只标记这次点击前已知的结果。
    const saved = Number(localStorage.getItem(seenKey) ?? 0);
    const viewedCount = Math.max(
      records.completedCount,
      seen.data ?? 0,
      Number.isSafeInteger(saved) ? saved : 0
    );
    await seen.mutate(viewedCount, { revalidate: false });
    localStorage.setItem(seenKey, String(viewedCount));
  }
  return { count, hasUnread, markViewed, error: summary.error ?? seen.error };
}
