import { afterEach, expect, it, vi } from 'vitest';
const poll = vi.hoisted(() => vi.fn());
vi.mock('server-only', () => ({}));
vi.mock('@/lib/textures/poll-ai-texture-jobs', () => ({
  pollPendingAiTextures: poll,
}));
import { GET } from '@/app/api/texture-generation/sync/route';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

it('后台轮询拒绝无鉴权、错误鉴权及未配置密钥，不能由访客任意触发', async () => {
  vi.stubEnv('CRON_SECRET', 'test-secret');
  expect(
    (await GET(new Request('https://app.invalid/api/texture-generation/sync')))
      .status
  ).toBe(401);
  expect(
    (
      await GET(
        new Request('https://app.invalid/api/texture-generation/sync', {
          headers: { authorization: 'Bearer wrong' },
        })
      )
    ).status
  ).toBe(401);
  vi.stubEnv('CRON_SECRET', '');
  expect(
    (
      await GET(
        new Request('https://app.invalid/api/texture-generation/sync', {
          headers: { authorization: 'Bearer ' },
        })
      )
    ).status
  ).toBe(401);
  expect(poll).not.toHaveBeenCalled();
});

it('正确的后台请求可以在浏览器关闭后独立同步任务', async () => {
  vi.stubEnv('CRON_SECRET', 'test-secret');
  poll.mockResolvedValue(2);
  const response = await GET(
    new Request('https://app.invalid/api/texture-generation/sync', {
      headers: { authorization: 'Bearer test-secret' },
    })
  );
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ checked: 2 });
  expect(poll).toHaveBeenCalledTimes(1);
});
