import 'server-only';
import { z } from 'zod';
import { aiTextureEndpoints, requireFalKey } from './ai-texture-config';
import type { AiTextureMethod } from './ai-texture-types';

const receiptSchema = z.object({ request_id: z.string().min(1) });

export async function submitFalTextureRequest(
  method: AiTextureMethod,
  input: Record<string, unknown>,
  webhookUrl: string
) {
  // 付费请求只发送一次；超时和回执缺失必须等待回调，不能重发或直接退款。
  const endpoint = new URL(
    `https://queue.fal.run/${aiTextureEndpoints[method]}`
  );
  endpoint.searchParams.set('fal_webhook', webhookUrl);
  const response = await fetch(endpoint.toString(), {
    method: 'POST',
    headers: {
      Authorization: `Key ${requireFalKey()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(input),
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`材质生成提交失败：HTTP ${response.status}`);
  }
  const receipt = receiptSchema.parse(await response.json());
  return receipt.request_id;
}
