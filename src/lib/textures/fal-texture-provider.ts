import 'server-only';
import { ApiError, createFalClient } from '@fal-ai/client';
import { aiTextureEndpoints, requireFalKey } from './ai-texture-config';
import { parseAiTextureMaps } from './ai-texture-result';
import type { AiTextureMethod } from './ai-texture-types';
import { submitFalTextureRequest } from './submit-fal-texture-request';

class FalTextureFailedError extends Error {}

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

export async function submitFalTexture(
  method: AiTextureMethod,
  prompt: string,
  file?: File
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
  return submitFalTextureRequest(method, {
    ...output,
    prompt,
    enable_prompt_expansion: true,
    image_size: { width: 2048, height: 2048 },
    num_images: 1,
    upscale_factor: 0,
    ...(imageUrl && { image_url: imageUrl }),
  });
}

export async function readFalTexture(
  method: AiTextureMethod,
  requestId: string
) {
  const client = falClient();
  const endpoint = aiTextureEndpoints[method];
  const status = await client.queue.status(endpoint, { requestId });
  if (status.status !== 'COMPLETED') return null;
  try {
    const result = await client.queue.result(endpoint, { requestId });
    return parseAiTextureMaps(result.data);
  } catch (error) {
    if (error instanceof ApiError)
      throw new FalTextureFailedError(`生成接口返回失败：${error.status}`, {
        cause: error,
      });
    throw error;
  }
}

export function isTerminalFalFailure(error: unknown) {
  return (
    error instanceof FalTextureFailedError ||
    (error instanceof ApiError && [400, 404, 422].includes(error.status))
  );
}
