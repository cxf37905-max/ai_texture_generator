import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { screenTexturePrompt } from '@/lib/textures/texture-safety';
const { scanPrompt, putObject } = vi.hoisted(() => ({
  scanPrompt: vi.fn(),
  putObject: vi.fn(),
}));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/textures/texture-r2-storage', () => ({
  textureR2Storage: () => ({ putObject }),
}));
vi.mock('@waffo/pancake-ts', () => ({
  ScanSemanticMode: { Enforce: 'enforce' },
  WaffoPancake: class {
    contentSafety = { scanPrompt };
  },
}));
beforeEach(() => {
  vi.stubEnv('WAFFO_MERCHANT_ID', 'fixture');
  vi.stubEnv('WAFFO_PRIVATE_KEY', 'fixture');
  putObject.mockResolvedValue({ ok: true });
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
it.each([
  'allow',
  'block',
  'review',
  'unknown',
])('只有明确放行且有记录才能生成 %s', async (action) => {
  scanPrompt.mockResolvedValue({ action, requestId: 'REQ_test' });
  const result = screenTexturePrompt('job', 'oak grain');
  if (action === 'allow') await expect(result).resolves.toBe('REQ_test');
  else await expect(result).rejects.toThrow();
  expect(putObject).toHaveBeenCalledWith(
    'generations/job/safety/REQ_test.json',
    expect.not.stringContaining('oak grain'),
    'application/json'
  );
});
it('扫描未返回编号时不能放行', async () => {
  scanPrompt.mockResolvedValue({ action: 'allow' });
  await expect(screenTexturePrompt('job', 'oak grain')).rejects.toMatchObject({
    status: 503,
  });
});
