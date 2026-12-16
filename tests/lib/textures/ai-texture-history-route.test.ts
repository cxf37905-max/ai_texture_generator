import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AiTextureJob } from '@/lib/textures/ai-texture-types';
const fixture = vi.hoisted(() => ({
  session: vi.fn(),
  list: vi.fn(),
  poll: vi.fn(),
  after: [] as (() => Promise<void>)[],
}));
vi.mock('@/lib/require-session', () => ({
  requireSession: fixture.session,
  unauthorizedResponse: () => new Response('Unauthorized', { status: 401 }),
}));
vi.mock('@/lib/textures/ai-texture-history', () => ({
  listAiTextureHistory: fixture.list,
}));
vi.mock('@/lib/textures/poll-ai-texture-jobs', () => ({
  pollAiTextureJob: fixture.poll,
}));
vi.mock('next/server', () => ({
  after: (callback: () => Promise<void>) => fixture.after.push(callback),
}));
import { GET } from '@/app/api/texture-generation/history/route';
const request = (page = '1') =>
  new Request(
    `http://localhost:3000/api/texture-generation/history?page=${page}`
  );
const job = (id: string, status: AiTextureJob['status']): AiTextureJob => ({
  id,
  status,
  method: 'description',
  credits: 10,
  category: 'wood',
});
beforeEach(() => {
  vi.resetAllMocks();
  fixture.after = [];
  fixture.session.mockResolvedValue({ user: { id: 'owner' } });
  fixture.list.mockResolvedValue({ items: [], hasMore: false });
  fixture.poll.mockResolvedValue(undefined);
});
describe('我的生成记录继续查询原任务', () => {
  it('未登录时不读记录，也不查询任何平台任务', async () => {
    fixture.session.mockResolvedValue(null);
    expect((await GET(request())).status).toBe(401);
    expect(fixture.list).not.toHaveBeenCalled();
    expect(fixture.after).toHaveLength(0);
  });
  it.each([
    '0',
    '-1',
    '1.5',
    '10001',
  ])('页码 %s 无效时拒绝请求', async (page) => {
    expect((await GET(request(page))).status).toBe(400);
    expect(fixture.list).not.toHaveBeenCalled();
  });
  it('从服务端会话取用户，只检查这一页尚未完成的任务', async () => {
    const history = {
      items: [
        job('queued', 'queued'),
        job('completed', 'completed'),
        job('saving', 'saving'),
        job('failed', 'failed'),
        job('submitting', 'submitting'),
      ],
      hasMore: false,
    };
    fixture.list.mockResolvedValue(history);
    const response = await GET(request('2'));
    expect(fixture.list).toHaveBeenCalledWith('owner', 2);
    expect(await response.json()).toEqual(history);
    expect(response.headers.get('cache-control')).toContain('no-store');
    expect(fixture.poll).not.toHaveBeenCalled();
    await fixture.after[0]();
    expect(fixture.poll.mock.calls.map(([id]) => id)).toEqual([
      'queued',
      'saving',
      'submitting',
    ]);
  });
  it('没有进行中的任务时不发起后台查询', async () => {
    fixture.list.mockResolvedValue({
      items: [job('completed', 'completed')],
      hasMore: false,
    });
    await GET(request());
    expect(fixture.after).toHaveLength(0);
  });
  it('同时只查询两笔，沿用原任务查询入口，不创建新的付费生成', async () => {
    fixture.list.mockResolvedValue({
      items: Array.from({ length: 5 }, (_, index) =>
        job(`job-${index}`, 'queued')
      ),
      hasMore: false,
    });
    let active = 0;
    let maximum = 0;
    fixture.poll.mockImplementation(async () => {
      active++;
      maximum = Math.max(maximum, active);
      await Promise.resolve();
      active--;
    });
    await GET(request());
    await fixture.after[0]();
    expect(fixture.poll).toHaveBeenCalledTimes(5);
    expect(maximum).toBe(2);
  });
});
