import 'server-only';
import { ScanSemanticMode, WaffoPancake } from '@waffo/pancake-ts';
import { textureR2Storage } from './texture-r2-storage';

export class TextureSafetyError extends Error {
  constructor(
    readonly status: 400 | 503,
    message: string
  ) {
    super(message);
  }
}

// 与私有生成记录一同保存，不写入公开贴图目录，也不额外保存提示词和图片。
async function record(id: string, stage: string, decision: object) {
  const saved = await textureR2Storage({ timeout: 8000 }).putObject(
    `generations/${id}/safety/${stage}.json`,
    JSON.stringify({ ...decision, checkedAt: new Date().toISOString() }),
    'application/json'
  );
  if (!saved.ok) throw new Error('Unable to save safety decision.');
}

export async function screenTexturePrompt(id: string, prompt: string) {
  try {
    const merchantId = process.env.WAFFO_MERCHANT_ID;
    const privateKey = process.env.WAFFO_PRIVATE_KEY;
    if (!merchantId || !privateKey)
      throw new Error('Missing safety credentials.');
    const client = new WaffoPancake({
      merchantId,
      privateKey,
      environment: process.env.WAFFO_DEBUG === 'true' ? 'test' : 'prod',
      fetch: (url, init) =>
        fetch(url, { ...init, signal: AbortSignal.timeout(10000) }),
    });
    const { action, requestId, reasonCode, matchedCategories, semanticStatus } =
      await client.contentSafety.scanPrompt({
        prompt,
        semantic: ScanSemanticMode.Enforce,
      });
    if (!requestId || !/^[\w-]+$/.test(requestId))
      throw new Error('Invalid safety receipt.');
    await record(id, requestId, {
      action,
      requestId,
      reasonCode,
      matchedCategories,
      semanticStatus,
    });
    if (action === 'block')
      throw new TextureSafetyError(
        400,
        'Please revise your description to follow our acceptable use policy. No credits were charged.'
      );
    if (action === 'review')
      throw new TextureSafetyError(
        400,
        'This description needs review. Try a different description or try again later. No credits were charged.'
      );
    if (action !== 'allow') throw new Error('Missing safety verdict.');
    return requestId;
  } catch (error) {
    if (error instanceof TextureSafetyError) throw error;
    throw new TextureSafetyError(
      503,
      'Safety checks are temporarily unavailable. Please try again later. No credits were charged.'
    );
  }
}

export function recordTextureOutput(
  id: string,
  requestId: string,
  action: 'returned' | 'blocked'
) {
  return record(id, 'output', {
    provider: 'fal',
    safetyChecker: true,
    requestId,
    action,
  });
}
