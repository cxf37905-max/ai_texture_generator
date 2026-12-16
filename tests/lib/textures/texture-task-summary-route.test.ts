import { beforeEach, expect, it, vi } from 'vitest';
const fixture = vi.hoisted(() => ({
  session: vi.fn(),
  summary: vi.fn(),
  poll: vi.fn(),
  after: [] as (() => Promise<void>)[],
}));
vi.mock('@/lib/require-session', () => ({
  requireSession: fixture.session,
  unauthorizedResponse: () => new Response('Unauthorized', { status: 401 }),
}));
vi.mock('@/lib/textures/texture-task-summary', () => ({
  readTextureTaskSummary: fixture.summary,
}));
vi.mock('@/lib/textures/poll-ai-texture-jobs', () => ({
  pollAiTextureJob: fixture.poll,
}));
vi.mock('next/server', () => ({
  after: (callback: () => Promise<void>) => fixture.after.push(callback),
}));
import { GET } from '@/app/api/texture-generation/summary/route';
beforeEach(() => {
  vi.resetAllMocks();
  fixture.after = [];
  fixture.session.mockResolvedValue({ user: { id: 'owner' } });
  fixture.summary.mockResolvedValue({ ids: [], completedCount: 0 });
});
it('未登录拒绝查询任务数量', async () => {
  fixture.session.mockResolvedValue(null);
  expect(
    (await GET(new Request('http://localhost/api/texture-generation/summary')))
      .status
  ).toBe(401);
  expect(fixture.summary).not.toHaveBeenCalled();
});
it('从会话取账号，覆盖所有待处理任务，返回不缓存且只查询原任务', async () => {
  fixture.summary.mockResolvedValue({
    ids: ['a', 'b', 'c'],
    completedCount: 5,
  });
  const response = await GET(
    new Request('http://localhost/api/texture-generation/summary?userId=other')
  );
  expect(fixture.summary).toHaveBeenCalledWith('owner');
  expect(await response.json()).toEqual({
    ids: ['a', 'b', 'c'],
    completedCount: 5,
  });
  expect(response.headers.get('cache-control')).toContain('no-store');
  await fixture.after[0]();
  expect(fixture.poll.mock.calls).toEqual([['a'], ['b'], ['c']]);
});
it('没有生成中任务时不再查询支付平台或生成平台', async () => {
  await GET(new Request('http://localhost/api/texture-generation/summary'));
  expect(fixture.after).toHaveLength(0);
  expect(fixture.poll).not.toHaveBeenCalled();
});
