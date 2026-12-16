import { afterEach, beforeEach, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import {
  falTextureWebhookUrl,
  validFalTextureCallbackToken,
} from '@/lib/textures/fal-texture-webhook-url';
const id = '0b193cf2-d709-4302-ae91-b4c4c09f27ef';
beforeEach(() => {
  vi.stubEnv('FAL_KEY', 'test-private-key');
  vi.stubEnv('FAL_WEBHOOK_BASE_URL', 'https://public.example');
});
afterEach(() => vi.unstubAllEnvs());
it('回调绑定本地任务，不泄露 API 密钥，篡改任务编号不能使用', () => {
  const url = new URL(falTextureWebhookUrl(id));
  expect(url.pathname).toBe(`/api/webhooks/fal/textures/${id}`);
  expect(url.toString()).not.toContain('test-private-key');
  expect(validFalTextureCallbackToken(id, url.searchParams.get('token'))).toBe(
    true
  );
  expect(
    validFalTextureCallbackToken('different', url.searchParams.get('token'))
  ).toBe(false);
  expect(validFalTextureCallbackToken(id, null)).toBe(false);
});
it('本地没有公网通道时在调用付费接口前就拒绝不可靠回调地址', () => {
  vi.stubEnv('FAL_WEBHOOK_BASE_URL', 'http://localhost:3000');
  expect(() => falTextureWebhookUrl(id)).toThrow('公开 HTTPS');
});
