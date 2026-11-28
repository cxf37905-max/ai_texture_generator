import 'server-only';
import { z } from 'zod';
import { aiTextureEndpoints, requireFalKey } from './ai-texture-config';
import type { AiTextureMethod } from './ai-texture-types';

const receiptSchema = z.object({ request_id: z.string().min(1) });

export async function submitFalTextureRequest(
  method: AiTextureMethod,
  input: Record<string, unknown>
) {
  // SDK 的排队提交会覆盖全局重试配置；付费请求直接发送一次，失败交给任务退款流程。
  const response = await fetch(
    `https://queue.fal.run/${aiTextureEndpoints[method]}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Key ${requireFalKey()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(30000),
    }
  );
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`材质生成提交失败：HTTP ${response.status}`);
  }
  const receipt = receiptSchema.parse(await response.json());
  return receipt.request_id;
}
