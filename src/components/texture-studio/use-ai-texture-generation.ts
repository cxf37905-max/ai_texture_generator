'use client';

import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import useSWR from 'swr';
import { toast } from 'sonner';
import { creditsKeys, useCreditBalance } from '@/hooks/use-credits';
import { authClient } from '@/lib/auth-client';
import {
  isAiTexturePending,
  type AiTextureJob,
  type AiTextureMethod,
} from '@/lib/textures/ai-texture-types';
import type { MaterialCategory } from '@/lib/textures/material-categories';
import type { GenerationMethod } from './texture-generation-input';

interface MethodJobs {
  latest: AiTextureJob | null;
  active: AiTextureJob | null;
}

async function readResponse<T>(response: Response): Promise<T> {
  const body = await response.json();
  if (!response.ok)
    throw new Error(body.error ?? 'Unable to read your generation.');
  return body;
}

export function useAiTextureGeneration(
  category: MaterialCategory,
  method: GenerationMethod,
  applyMaterial: (job: AiTextureJob) => void,
  enabled = true
) {
  const { data: session, isPending: checkingSession } = authClient.useSession();
  const userId = session?.user.id;
  const balance = useCreditBalance(userId);
  const queryClient = useQueryClient();
  const [accountJobs, setAccountJobs] = useState<{
    owner?: string;
    records: Partial<Record<AiTextureMethod, MethodJobs>>;
  }>({ records: {} });
  const jobs = accountJobs.owner === userId ? accountJobs.records : {};
  const [submitting, setSubmitting] = useState<
    Partial<Record<AiTextureMethod, boolean>>
  >({});
  const [failures, setFailures] = useState<
    Partial<Record<AiTextureMethod, string>>
  >({});
  const current = useRef({ method, userId, applyMaterial });
  current.current = { method, userId, applyMaterial };
  const historyReads = useRef(new Map<string, Promise<MethodJobs>>());

  function readMethodJobs([url, owner]: readonly [string, string]) {
    const key = `${url}:${owner}`;
    const inFlight = historyReads.current.get(key);
    if (inFlight) return inFlight;

    const request = fetch(url)
      .then(readResponse<MethodJobs>)
      .finally(() => historyReads.current.delete(key));
    historyReads.current.set(key, request);
    return request;
  }

  function refreshCredits() {
    void queryClient.invalidateQueries({ queryKey: creditsKeys.all });
  }

  function receiveJobs(
    next: MethodJobs,
    forMethod: AiTextureMethod,
    owner: string
  ) {
    if (current.current.userId !== owner) return;
    setAccountJobs((previous) => ({
      owner,
      records: {
        ...(previous.owner === owner ? previous.records : {}),
        [forMethod]: next,
      },
    }));
    if (next.latest && current.current.method === forMethod)
      current.current.applyMaterial(next.latest);
    if (next.active?.status === 'failed') refreshCredits();
  }

  const historyKey =
    enabled && userId && method !== 'selection'
      ? ([`/api/texture-generation/latest?method=${method}`, userId] as const)
      : null;

  const latest = useSWR<MethodJobs>(historyKey, readMethodJobs, {
    revalidateOnMount: true,
    revalidateOnFocus: true,
    refreshInterval: (records) =>
      isAiTexturePending(records?.active) ? 2000 : 0,
    onSuccess: (records) => {
      if (method !== 'selection' && userId)
        receiveJobs(records, method, userId);
    },
  });
  const selected = method === 'selection' ? undefined : jobs[method];
  const active = selected?.active;
  const pending = isAiTexturePending(active);

  async function generate(
    forMethod: AiTextureMethod,
    prompt: string,
    file?: File
  ) {
    if (
      !userId ||
      submitting[forMethod] ||
      isAiTexturePending(jobs[forMethod]?.active)
    )
      return;
    setFailures((previous) => ({ ...previous, [forMethod]: undefined }));
    setSubmitting((previous) => ({ ...previous, [forMethod]: true }));
    let lastCompleted = jobs[forMethod]?.latest ?? null;
    if (latest.isLoading && historyKey) {
      // 点击后复用正在进行的查询，确认没有旧任务在运行再提交。
      try {
        const restored = await readMethodJobs(historyKey);
        if (
          current.current.userId !== userId ||
          isAiTexturePending(restored.active)
        ) {
          setSubmitting((previous) => ({ ...previous, [forMethod]: false }));
          return;
        }
        lastCompleted = restored.latest;
      } catch {
        setFailures((previous) => ({
          ...previous,
          [forMethod]: 'Unable to check progress. Please try again later.',
        }));
        setSubmitting((previous) => ({ ...previous, [forMethod]: false }));
        return;
      }
    }
    // 每次明确点击生成都是一个新任务；查询和恢复永远不会走到这里。
    const id = crypto.randomUUID();
    const form = new FormData();
    form.set('id', id);
    form.set('method', forMethod);
    form.set('category', category);
    form.set('prompt', prompt);
    if (file) form.set('image', file);
    try {
      const next = await readResponse<AiTextureJob>(
        await fetch('/api/texture-generation', { method: 'POST', body: form })
      );
      const records = { latest: lastCompleted, active: next };
      receiveJobs(records, forMethod, userId);
      if (current.current.method === forMethod) await latest.mutate(records);
      refreshCredits();
    } catch (error) {
      // 不重发 POST。网络中断时只查回执，防止一次操作重复付费。
      try {
        const recovered = await readResponse<AiTextureJob>(
          await fetch(`/api/texture-generation/${id}`)
        );
        receiveJobs(
          { latest: lastCompleted, active: recovered },
          forMethod,
          userId
        );
        if (current.current.method === forMethod) await latest.mutate();
        refreshCredits();
      } catch {
        const message =
          error instanceof Error
            ? error.message
            : 'Unable to start generation. Please try again later.';
        setFailures((previous) => ({ ...previous, [forMethod]: message }));
        toast.error(message);
      }
    } finally {
      setSubmitting((previous) => ({ ...previous, [forMethod]: false }));
    }
  }

  return {
    generate,
    session,
    checkingSession,
    balance: balance.data,
    busy: (method !== 'selection' && Boolean(submitting[method])) || pending,
    error:
      (method === 'selection' ? null : failures[method]) ??
      (latest.error
        ? 'Unable to check progress. Please try again later.'
        : active?.status === 'failed'
          ? active.error
          : null),
    status: active?.status,
  };
}
