import { afterEach, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
import {
  aiTextureCost,
  aiTexturePrices,
  requireFalKey,
} from '@/lib/textures/ai-texture-config';
import { aiTextureCreditCosts } from '@/lib/textures/ai-texture-pricing';
afterEach(() => vi.unstubAllEnvs());

it.each([
  ['description', 15],
  ['image', 15],
  ['photo', 20],
] as const)('生成方式 %s 按已确定的标准扣除 %i 积分', (method, credits) => {
  expect(aiTextureCost(method)).toBe(credits);
});
it.each([
  ['description', 1024, 5],
  ['description', 2048, 15],
  ['image', 1024, 5],
  ['image', 2048, 15],
  ['photo', 1024, 10],
  ['photo', 2048, 20],
] as const)('%s的%i分辨率按确认的价格扣%i积分', (method, resolution, credits) => {
  expect(aiTextureCost(method, resolution)).toBe(credits);
});
it('展示的价格与服务端实际扣费一致', () => {
  expect(aiTextureCreditCosts).toEqual({
    description: aiTextureCost('description'),
    image: aiTextureCost('image'),
    photo: aiTextureCost('photo'),
  });
  expect(aiTexturePrices()).toEqual(aiTextureCreditCosts);
});
it('缺少服务密钥时立即失败', () => {
  vi.stubEnv('FAL_KEY', '');
  expect(() => requireFalKey()).toThrow('FAL_KEY');
});
