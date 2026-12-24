import 'server-only';
import { createFalClient } from '@fal-ai/client';
import { z } from 'zod';
import { aiTextureEndpoints, requireFalKey } from './ai-texture-config';
import { parseAiTextureMaps } from './ai-texture-result';
import type { AiTextureMethod, AiTextureResolution } from './ai-texture-types';
import { submitFalTextureRequest } from './submit-fal-texture-request';
import {
  FalTextureFailedError,
  UnsafeTextureOutputError,
} from './fal-texture-failure';

function falClient() {
  return createFalClient({
    credentials: requireFalKey(),
    retry: { maxRetries: 0 },
    fetch: (url, options) =>
      fetch(url, {
        ...options,
        signal: AbortSignal.any([
          ...(options?.signal ? [options.signal] : []),
          AbortSignal.timeout(30000),
        ]),
      }),
  });
}

export async function prepareFalTexture(
  method: AiTextureMethod,
  prompt: string,
  file?: File,
  resolution: AiTextureResolution = 2048
) {
  const client = falClient();
  const imageUrl = file ? await client.storage.upload(file) : undefined;
  const maps = [
    'basecolor',
    'normal',
    'roughness',
    'height',
    'metalness',
  ] as const;
  const output = { maps: [...maps], output_format: 'png' as const };
  return {
    ...output,
    prompt,
    enable_prompt_expansion: true,
    enable_safety_checker: true,
    image_size: { width: resolution, height: resolution },
    num_images: 1,
    upscale_factor: 0,
    ...(imageUrl && { image_url: imageUrl }),
  };
}

export function submitFalTexture(
  method: AiTextureMethod,
  input: Record<string, unknown>,
  webhookUrl: string
) {
  return submitFalTextureRequest(method, input, webhookUrl);
}

export async function readFalTexture(
  method: AiTextureMethod,
  requestId: string
) {
  const client = falClient();
  const endpoint = aiTextureEndpoints[method];
  const status = await client.queue.status(endpoint, { requestId });
  if (status.status !== 'COMPLETED') return null;
  // 只有平台的已完成任务明确带有失败结果，才能触发积分返还。
  const failure = z
    .object({ status: z.literal('COMPLETED'), error: z.string().min(1) })
    .safeParse(status);
  if (failure.success)
    throw new FalTextureFailedError(`生成平台确认失败：${failure.data.error}`);
  const result = await client.queue.result(endpoint, { requestId });
  const flags = (result.data as { has_nsfw_concepts?: unknown })
    .has_nsfw_concepts;
  if (flags === true || (Array.isArray(flags) && flags.some(Boolean)))
    throw new UnsafeTextureOutputError('Output blocked by the safety checker.');
  return parseAiTextureMaps(result.data);
}

export function isTerminalFalFailure(error: unknown) {
  return error instanceof FalTextureFailedError;
}
