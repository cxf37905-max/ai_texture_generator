import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const distributeCredits = vi.hoisted(() => vi.fn());

vi.mock('@/credits/distribute', () => ({
  distributeCreditsToAllUsers: distributeCredits,
}));

import { GET } from '@/app/api/distribute-credits/route';

beforeEach(() => {
  vi.stubEnv('CRON_SECRET', 'test-cron-secret');
  vi.stubEnv('CRON_JOBS_USERNAME', 'test-cron-user');
  vi.stubEnv('CRON_JOBS_PASSWORD', 'test-cron-password');
  distributeCredits.mockReset().mockResolvedValue({
    usersCount: 3,
    processedCount: 3,
    errorCount: 0,
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

function creditRequest(authorization?: string) {
  return new Request('http://localhost/api/distribute-credits', {
    headers: authorization ? { authorization } : undefined,
  });
}

describe('积分定时任务验证', () => {
  it('已移除的 Bearer 入口即使密钥正确也不能发放积分', async () => {
    const response = await GET(creditRequest('Bearer test-cron-secret'));
    expect(response.status).toBe(401);
    expect(distributeCredits).not.toHaveBeenCalled();
  });

  it('继续兼容已有 Basic 验证', async () => {
    const credentials = Buffer.from(
      'test-cron-user:test-cron-password'
    ).toString('base64');
    const response = await GET(creditRequest(`Basic ${credentials}`));
    expect(response.status).toBe(200);
    expect(distributeCredits).toHaveBeenCalledOnce();
  });

  it.each([
    undefined,
    'Bearer wrong',
    'Bearer test-cron-secrex',
  ])('拒绝缺少或错误的密钥：%s', async (authorization) => {
    const response = await GET(creditRequest(authorization));
    expect(response.status).toBe(401);
    expect(distributeCredits).not.toHaveBeenCalled();
  });

  it('没有配置密钥时，空 Bearer 也不能执行积分发放', async () => {
    vi.stubEnv('CRON_SECRET', '');
    const response = await GET(creditRequest('Bearer '));
    expect(response.status).toBe(401);
    expect(distributeCredits).not.toHaveBeenCalled();
  });
});
