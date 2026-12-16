import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { requireFalKey } from './ai-texture-config';

function callbackToken(id: string) {
  return createHmac('sha256', requireFalKey())
    .update(`texture-result:${id}`)
    .digest('hex');
}

export function falTextureWebhookUrl(id: string) {
  const origin =
    process.env.FAL_WEBHOOK_BASE_URL || process.env.NEXT_PUBLIC_BASE_URL;
  if (!origin) throw new Error('缺少生成结果回调的公开网站地址');
  const base = new URL(origin);
  if (
    base.protocol !== 'https:' ||
    base.hostname === 'localhost' ||
    base.hostname === '127.0.0.1'
  )
    throw new Error('生成结果回调必须使用公开 HTTPS 地址');
  const url = new URL(`/api/webhooks/fal/textures/${id}`, base.origin);
  url.searchParams.set('token', callbackToken(id));
  return url.toString();
}

export function validFalTextureCallbackToken(id: string, token: string | null) {
  return Boolean(
    token &&
      /^[a-f0-9]{64}$/.test(token) &&
      timingSafeEqual(
        Buffer.from(token, 'hex'),
        Buffer.from(callbackToken(id), 'hex')
      )
  );
}
