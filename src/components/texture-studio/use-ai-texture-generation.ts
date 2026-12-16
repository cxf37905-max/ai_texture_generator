'use client';

import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import useSWR from 'swr';
import { toast } from 'sonner';
import { creditsKeys, useCreditBalance } from '@/hooks/use-credits';
import { authClient } from '@/lib/auth-client';
import { previewGenerationCharge } from '@/stores/generation-balance';
import { aiTextureCredits } from '@/lib/textures/ai-texture-pricing';
import {
  isAiTexturePending,
  type AiTextureJob,
  type AiTextureMethod,
  type AiTextureResolution,
} from '@/lib/textures/ai-texture-types';
import type { MaterialCategory } from '@/lib/textures/material-categories';
import type { GenerationMethod } from './texture-generation-input';
import {
  beginTextureSubmission,
  settleTextureSubmission,
} from '@/hooks/use-texture-task-summary';
import {
  animateTextureSubmission,
  type TextureSubmissionOrigin,
} from './animate-texture-submission';

interface MethodJobs {
  latest: AiTextureJob | null;
  active: AiTextureJob | null;
}

class GenerationRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string
  ) {
    super(message);
  }
}

async function readResponse<T>(response: Response): Promise<T> {
  const body = await response.json();
  if (!response.ok)
    throw new GenerationRequestError(
      body.error ?? 'Unable to read your generation.',
      response.status,
      body.code
    );
  return body;
}

export function useAiTextureGeneration(
  category: MaterialCategory,
  method: GenerationMethod,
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
  const [checking, setChecking] = useState<
    Partial<Record<AiTextureMethod, boolean>>
  >({});
  const [creditShortfall, setCreditShortfall] = useState<{
    owner: string;
    requiredCredits: number;
    balance?: number;
  } | null>(null);
  const [duplicate, setDuplicate] = useState<{
    owner: string;
    method: AiTextureMethod;
    category: MaterialCategory;
    prompt: string;
    resolution: AiTextureResolution;
    file?: File;
  } | null>(null);
  const requests = useRef(new Map<AiTextureMethod, string>());
  const accepted = useRef(new Map<AiTextureMethod, AiTextureJob>());
  const submittedInputs = useRef(
    new Map<
      AiTextureMethod,
      {
        id: string;
        prompt: string;
        category: MaterialCategory;
        file?: File;
      }
    >()
  );
  const superseded = useRef(new Set<string>());
  const current = useRef({ method, userId });
  if (current.current.userId !== userId) {
    requests.current.clear();
    accepted.current.clear();
    submittedInputs.current.clear();
    superseded.current.clear();
  }
  current.current = { method, userId };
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
    const candidate = next.active;
    const previous = accepted.current.get(forMethod);
    const outstanding = requests.current.get(forMethod);
    if (outstanding && candidate?.id !== outstanding) return;
    if (previous && !candidate) return;
    if (candidate && superseded.current.has(`${owner}:${candidate.id}`)) return;
    if (
      previous &&
      candidate &&
      previous.id !== candidate.id &&
      previous.createdAt &&
      candidate.createdAt &&
      previous.createdAt > candidate.createdAt
    )
      return;
    if (
      previous?.id === candidate?.id &&
      !isAiTexturePending(previous) &&
      isAiTexturePending(candidate)
    )
      return;
    if (candidate) accepted.current.set(forMethod, candidate);
    setAccountJobs((previous) => ({
      owner,
      records: {
        ...(previous.owner === owner ? previous.records : {}),
        [forMethod]: next,
      },
    }));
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
      isAiTexturePending(records?.active) ||
      (method !== 'selection' &&
        isAiTexturePending(accepted.current.get(method)))
        ? 2000
        : 0,
    onSuccess: (records) => {
      if (method !== 'selection' && userId)
        receiveJobs(records, method, userId);
    },
  });
  // 站内返回时，当前账号和方式的缓存可能先于查询回执可用。
  const selected =
    !historyKey || method === 'selection'
      ? undefined
      : (jobs[method] ?? latest.data);
  const active = selected?.active;
  const pending = isAiTexturePending(active);
  const previewJob =
    active?.status === 'completed' ? active : pending ? null : selected?.latest;
  const checkingCurrentMethod =
    method !== 'selection' &&
    requests.current.has(method) &&
    Boolean(checking[method]);
  const submittingCurrentMethod =
    method !== 'selection' &&
    requests.current.has(method) &&
    Boolean(submitting[method]);

  async function generate(
    forMethod: AiTextureMethod,
    prompt: string,
    file?: File,
    origin?: TextureSubmissionOrigin,
    allowDuplicate = false,
    resolution: AiTextureResolution = 2048
  ) {
    if (!userId || requests.current.has(forMethod)) return;
    setDuplicate(null);
    setFailures((previous) => ({ ...previous, [forMethod]: undefined }));
    const previousJob =
      accepted.current.get(forMethod) ??
      (forMethod === method ? active : undefined);
    const previousInput = submittedInputs.current.get(forMethod);
    if (
      !allowDuplicate &&
      isAiTexturePending(previousJob) &&
      previousJob?.prompt?.trim() === prompt.trim() &&
      previousJob.category === category &&
      (previousJob.resolution ?? 2048) === resolution &&
      (forMethod === 'description' ||
        (previousInput?.id === previousJob.id && previousInput.file === file))
    ) {
      setDuplicate({
        owner: userId,
        method: forMethod,
        category,
        prompt,
        resolution,
        file,
      });
      return;
    }
    const requiredCredits = aiTextureCredits(forMethod, resolution);
    // 已知余额不足时立即打开套餐，不查询旧任务，也不上传图片。
    if (balance.data !== undefined && balance.data < requiredCredits) {
      setCreditShortfall({
        owner: userId,
        requiredCredits,
        balance: balance.data,
      });
      return;
    }
    const id = crypto.randomUUID();
    submittedInputs.current.set(forMethod, { id, prompt, category, file });
    const previousId =
      requests.current.get(forMethod) ?? accepted.current.get(forMethod)?.id;
    requests.current.set(forMethod, id);
    const isCurrentRequest = () =>
      current.current.userId === userId &&
      requests.current.get(forMethod) === id;
    setChecking((previous) => ({ ...previous, [forMethod]: true }));
    beginTextureSubmission(userId, id);
    animateTextureSubmission(origin);
    const lastCompleted = jobs[forMethod]?.latest ?? null;
    let available = balance.data;
    let canSubmit = false;
    try {
      if (available === undefined) {
        const checked = await balance.refetch();
        if (current.current.userId !== userId) return;
        if (checked.error || checked.data === undefined)
          throw new Error('Unable to check your credits. Please try again.');
        available = checked.data;
        if (checked.data < requiredCredits) {
          if (isCurrentRequest())
            setCreditShortfall({
              owner: userId,
              requiredCredits,
              balance: checked.data,
            });
          if (isCurrentRequest()) {
            setChecking((previous) => ({ ...previous, [forMethod]: false }));
            requests.current.delete(forMethod);
            if (previousId) void latest.mutate();
          }
          return;
        }
      }
      canSubmit = true;
    } catch (error) {
      if (isCurrentRequest())
        setFailures((previous) => ({
          ...previous,
          [forMethod]:
            error instanceof Error
              ? error.message
              : 'Unable to check progress. Please try again later.',
        }));
      if (isCurrentRequest()) {
        requests.current.delete(forMethod);
        if (previousId) void latest.mutate();
      }
      return;
    } finally {
      if (!canSubmit) settleTextureSubmission(userId, id);
      if (isCurrentRequest())
        setChecking((previous) => ({ ...previous, [forMethod]: false }));
    }
    if (current.current.userId !== userId) return;
    if (isCurrentRequest())
      setSubmitting((previous) => ({ ...previous, [forMethod]: true }));
    // 每次明确点击生成都是一个新任务；查询和恢复永远不会走到这里。
    const form = new FormData();
    form.set('id', id);
    form.set('method', forMethod);
    form.set('resolution', String(resolution));
    form.set('category', category);
    form.set('prompt', prompt);
    if (file) form.set('image', file);
    if (allowDuplicate) form.set('allowDuplicate', 'true');
    const finishPreview = previewGenerationCharge(
      userId,
      id,
      available,
      requiredCredits
    );
    const syncBalance = () =>
      queryClient.invalidateQueries({ queryKey: creditsKeys.all });
    let receivedJob: AiTextureJob | undefined;
    try {
      const next = await readResponse<AiTextureJob>(
        await fetch('/api/texture-generation', { method: 'POST', body: form })
      );
      receivedJob = next;
      void finishPreview(false, syncBalance);
      if (!isCurrentRequest()) return;
      if (previousId) superseded.current.add(`${userId}:${previousId}`);
      // 平台回执可能使用相同编号；客户端只接纳最后一次点击的回执。
      requests.current.delete(forMethod);
      const records = { latest: lastCompleted, active: next };
      receiveJobs(records, forMethod, userId);
      setSubmitting((previous) => ({ ...previous, [forMethod]: false }));
      if (current.current.method === forMethod) await latest.mutate(records);
    } catch (error) {
      if (!isCurrentRequest()) return;
      if (error instanceof GenerationRequestError && error.status < 500)
        void finishPreview(true, syncBalance);
      if (
        error instanceof GenerationRequestError &&
        error.status === 409 &&
        error.code === 'DUPLICATE_GENERATION'
      ) {
        setDuplicate({
          owner: userId,
          method: forMethod,
          category,
          prompt,
          resolution,
          file,
        });
        return;
      }
      if (error instanceof GenerationRequestError && error.status === 402) {
        setCreditShortfall({ owner: userId, requiredCredits });
        return;
      }
      if (error instanceof GenerationRequestError && error.status < 500) {
        setFailures((previous) => ({
          ...previous,
          [forMethod]: error.message,
        }));
        toast.error('Generation failed. Please try again.');
        return;
      }
      // 不重发 POST。网络中断时只查回执，防止一次操作重复付费。
      try {
        const recovered = await readResponse<AiTextureJob>(
          await fetch(`/api/texture-generation/${id}`)
        );
        receivedJob = recovered;
        void finishPreview(false, syncBalance);
        if (!isCurrentRequest()) return;
        if (previousId) superseded.current.add(`${userId}:${previousId}`);
        requests.current.delete(forMethod);
        receiveJobs(
          { latest: lastCompleted, active: recovered },
          forMethod,
          userId
        );
        setSubmitting((previous) => ({ ...previous, [forMethod]: false }));
        if (current.current.method === forMethod) await latest.mutate();
      } catch {
        if (!isCurrentRequest()) return;
        // 原请求是否已到平台仍不确定：持续查原任务，不能报生成失败或重发。
        receivedJob = {
          id,
          method: forMethod,
          category,
          prompt,
          resolution,
          credits: requiredCredits,
          status: 'submitting',
          createdAt: new Date().toISOString(),
        };
        requests.current.delete(forMethod);
        const records = { latest: lastCompleted, active: receivedJob };
        receiveJobs(records, forMethod, userId);
        setSubmitting((previous) => ({ ...previous, [forMethod]: false }));
        if (current.current.method === forMethod)
          await latest.mutate(records, { revalidate: false });
      }
    } finally {
      void finishPreview(false, syncBalance);
      settleTextureSubmission(userId, id, receivedJob);
      if (isCurrentRequest()) {
        requests.current.delete(forMethod);
        setSubmitting((previous) => ({ ...previous, [forMethod]: false }));
        if (previousId) void latest.mutate();
      }
    }
  }

  return {
    generate,
    session,
    checkingSession,
    previewJob,
    loadingHistory:
      enabled &&
      method !== 'selection' &&
      (checkingSession ||
        Boolean(
          historyKey &&
            !previewJob &&
            !active &&
            (!selected || latest.isLoading || latest.isValidating)
        )),
    balance: balance.data,
    activeJob: active,
    submitting: submittingCurrentMethod,
    checking: checkingCurrentMethod,
    creditShortfall: creditShortfall?.owner === userId ? creditShortfall : null,
    duplicateInput:
      duplicate?.owner === userId &&
      duplicate?.method === method &&
      duplicate.category === category
        ? duplicate
        : null,
    dismissDuplicate: () => setDuplicate(null),
    dismissCreditShortfall: () => setCreditShortfall(null),
    busy: submittingCurrentMethod || pending,
    error:
      (method === 'selection' ? null : failures[method]) ??
      (!checkingCurrentMethod &&
      !submittingCurrentMethod &&
      active?.status === 'failed'
        ? active.error
        : null),
    status: active?.status,
  };
}
