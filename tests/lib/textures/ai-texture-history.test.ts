// biome-ignore-all lint/suspicious/noExplicitAny: 用内存记录验证查询归属和顺序。
import { beforeEach, expect, it, vi } from 'vitest';

const fixture = vi.hoisted(() => ({
  rows: [] as any[],
  table: new Proxy({}, { get: (_, key) => String(key) }),
}));
vi.mock('server-only', () => ({}));
vi.mock('@/db/schema', () => ({ textureGeneration: fixture.table }));
vi.mock('drizzle-orm', () => ({
  eq: (key: string, value: unknown) => (row: any) => row[key] === value,
  and:
    (...tests: any[]) =>
    (row: any) =>
      tests.every((test) => test(row)),
  desc: (key: string) => key,
}));
vi.mock('@/db', () => ({
  getDb: async () => ({
    select: () => ({
      from: () => ({
        where: (predicate: any) => ({
          orderBy: () => ({
            limit: async (count: number) =>
              fixture.rows
                .filter(predicate)
                .sort((a, b) => b.createdAt - a.createdAt)
                .slice(0, count),
          }),
        }),
      }),
    }),
  }),
}));
vi.mock('@/lib/textures/ai-texture-jobs', () => ({
  publicAiTextureJob: (job: any) => ({
    id: job.id,
    status: job.status,
    method: job.method,
  }),
}));
import { latestAiTextureJobs } from '@/lib/textures/ai-texture-history';

beforeEach(() => {
  fixture.rows = [
    {
      id: 'old-description',
      userId: 'owner',
      method: 'description',
      status: 'completed',
      createdAt: 1,
    },
    {
      id: 'latest-description',
      userId: 'owner',
      method: 'description',
      status: 'completed',
      createdAt: 2,
    },
    {
      id: 'pending-description',
      userId: 'owner',
      method: 'description',
      status: 'queued',
      createdAt: 3,
    },
    {
      id: 'flat-image',
      userId: 'owner',
      method: 'image',
      status: 'completed',
      createdAt: 4,
    },
    {
      id: 'other-user',
      userId: 'other',
      method: 'description',
      status: 'completed',
      createdAt: 5,
    },
  ];
});

it('每种方式分别恢复最后成功结果，同时显示新任务状态，不能串到其他账号', async () => {
  expect(await latestAiTextureJobs('owner', 'description')).toEqual({
    latest: {
      id: 'latest-description',
      method: 'description',
      status: 'completed',
    },
    active: {
      id: 'pending-description',
      method: 'description',
      status: 'queued',
    },
  });
  expect((await latestAiTextureJobs('owner', 'image')).latest?.id).toBe(
    'flat-image'
  );
  expect(await latestAiTextureJobs('owner', 'photo')).toEqual({
    latest: null,
    active: null,
  });
});

it('新任务失败仍保留上次成功结果，不把失败任务当作材质覆盖', async () => {
  fixture.rows[2].status = 'failed';
  const result = await latestAiTextureJobs('owner', 'description');
  expect(result.latest?.id).toBe('latest-description');
  expect(result.active?.status).toBe('failed');
});
