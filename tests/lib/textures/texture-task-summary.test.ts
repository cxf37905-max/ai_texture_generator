// biome-ignore-all lint/suspicious/noExplicitAny: 用内存记录验证查询范围和计数。
import { beforeEach, expect, it, vi } from 'vitest';
const fixture = vi.hoisted(() => ({
  rows: [] as any[],
  table: new Proxy({}, { get: (_, key) => String(key) }),
}));
vi.mock('server-only', () => ({}));
vi.mock('@/db/schema', () => ({ textureGeneration: fixture.table }));
vi.mock('drizzle-orm', () => ({
  eq: (key: string, value: unknown) => (row: any) => row[key] === value,
  inArray: (key: string, values: unknown[]) => (row: any) =>
    values.includes(row[key]),
  and:
    (...tests: any[]) =>
    (row: any) =>
      tests.every((test) => test(row)),
  asc: (key: string) => key,
  count: () => 'count',
}));
vi.mock('@/db', () => ({
  getDb: async () => ({
    select: (projection: any) => ({
      from: () => ({
        where: (predicate: any) => {
          const rows = fixture.rows.filter(predicate);
          return projection.count
            ? Promise.resolve([{ count: rows.length }])
            : { orderBy: async () => rows.map((row) => ({ id: row.id })) };
        },
      }),
    }),
  }),
}));
import { readTextureTaskSummary } from '@/lib/textures/texture-task-summary';
beforeEach(() => {
  fixture.rows = [
    {
      id: 'old-pending',
      userId: 'owner',
      method: 'description',
      status: 'queued',
    },
    {
      id: 'new-done',
      userId: 'owner',
      method: 'description',
      status: 'completed',
    },
    { id: 'saving', userId: 'owner', method: 'photo', status: 'saving' },
    { id: 'uploading', userId: 'owner', method: 'image', status: 'submitting' },
    { id: 'failed', userId: 'owner', method: 'photo', status: 'failed' },
    { id: 'other', userId: 'other', method: 'image', status: 'queued' },
    { id: 'other-done', userId: 'other', method: 'image', status: 'completed' },
  ];
});
it('包含同方式的旧未完成任务和不同方式任务，失败不算成功，只计当前账号', async () => {
  expect(await readTextureTaskSummary('owner')).toEqual({
    ids: ['old-pending', 'saving', 'uploading'],
    completedCount: 1,
  });
  fixture.rows[0].status = 'completed';
  expect(await readTextureTaskSummary('owner')).toEqual({
    ids: ['saving', 'uploading'],
    completedCount: 2,
  });
});
it('新账号没有任务时返回零', async () =>
  expect(await readTextureTaskSummary('new')).toEqual({
    ids: [],
    completedCount: 0,
  }));

it('待处理任务超过记录页一页时也全部计数', async () => {
  fixture.rows.push(
    ...Array.from({ length: 30 }, (_, index) => ({
      id: `more-${index}`,
      userId: 'owner',
      method: 'description',
      status: 'queued',
    }))
  );
  expect((await readTextureTaskSummary('owner')).ids).toHaveLength(33);
});
