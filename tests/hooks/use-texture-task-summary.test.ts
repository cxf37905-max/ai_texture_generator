import { beforeEach, expect, it, vi } from 'vitest';
const fixture = vi.hoisted(() => ({
  cache: new Map<string, unknown>(),
  readers: new Map<string, (key: unknown) => unknown>(),
}));
const keyText = (key: unknown) => JSON.stringify(key);
vi.mock('swr', () => {
  const update = async (key: unknown, value: unknown) => {
    const name = JSON.stringify(key);
    const next =
      typeof value === 'function' ? value(fixture.cache.get(name)) : value;
    fixture.cache.set(name, next);
    return next;
  };
  return {
    mutate: update,
    default: (key: unknown, fetcher: (key: unknown) => unknown) => {
      const name = JSON.stringify(key);
      fixture.readers.set(name, fetcher);
      return {
        data: fixture.cache.get(name),
        mutate: async (value?: unknown) => {
          const next = value === undefined ? await fetcher(key) : value;
          return update(key, next);
        },
      };
    },
  };
});
let summary: typeof import('@/hooks/use-texture-task-summary');
const storage = new Map<string, string>();
const key = (owner = 'owner') => ['/api/texture-generation/summary', owner];
async function load(owner: string, ids: string[], completedCount: number) {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify({ ids, completedCount })))
  );
  summary.useTextureTaskSummary(owner);
  fixture.cache.set(
    keyText(key(owner)),
    await fixture.readers.get(keyText(key(owner)))!(key(owner))
  );
  const seenKey = `texture-results-seen:v1:${owner}`;
  fixture.cache.set(
    keyText(seenKey),
    await fixture.readers.get(keyText(seenKey))!(seenKey)
  );
  return summary.useTextureTaskSummary(owner);
}
beforeEach(async () => {
  vi.resetModules();
  fixture.cache.clear();
  fixture.readers.clear();
  storage.clear();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  });
  summary = await import('@/hooks/use-texture-task-summary');
});
it('多个方式同时提交按任务编号计数，重复回执不多算，账号不串', () => {
  summary.beginTextureSubmission('owner', 'a');
  summary.beginTextureSubmission('owner', 'a');
  summary.beginTextureSubmission('owner', 'b');
  summary.beginTextureSubmission('other', 'c');
  expect(summary.useTextureTaskSummary('owner').count).toBe(2);
  expect(summary.useTextureTaskSummary('other').count).toBe(1);
  const job = {
    id: 'a',
    status: 'queued' as const,
    method: 'image' as const,
    credits: 10,
    category: 'wood',
  };
  summary.settleTextureSubmission('owner', 'a', job);
  summary.settleTextureSubmission('owner', 'a', job);
  expect(summary.useTextureTaskSummary('owner').count).toBe(2);
  summary.settleTextureSubmission('owner', 'b');
  expect(summary.useTextureTaskSummary('owner').count).toBe(1);
});
it('服务器查询先返回时，仍保留尚未收到回执的提交', async () => {
  summary.beginTextureSubmission('owner', 'a');
  expect((await load('owner', [], 0)).count).toBe(1);
  summary.settleTextureSubmission('owner', 'a');
  expect((await load('owner', [], 0)).count).toBe(0);
});
it('全部结束出现红点，点击清除，刷新不重现，新结果才再次出现', async () => {
  const pending = await load('owner', ['a', 'b'], 0);
  expect(pending.count).toBe(2);
  expect(pending.hasUnread).toBe(false);
  expect((await load('owner', ['b'], 1)).hasUnread).toBe(false);
  const ready = await load('owner', [], 2);
  expect(ready.hasUnread).toBe(true);
  await ready.markViewed();
  expect(summary.useTextureTaskSummary('owner').hasUnread).toBe(false);
  fixture.cache.clear();
  expect((await load('owner', [], 2)).hasUnread).toBe(false);
  expect((await load('owner', [], 3)).hasUnread).toBe(true);
});
it('失败任务移除数字，不伪造成功结果或给其他账号清除红点', async () => {
  await load('owner', [], 1);
  await load('other', [], 2);
  await summary.useTextureTaskSummary('owner').markViewed();
  expect(summary.useTextureTaskSummary('other').hasUnread).toBe(true);
  summary.beginTextureSubmission('owner', 'failed');
  summary.settleTextureSubmission('owner', 'failed', {
    id: 'failed',
    status: 'failed',
    method: 'photo',
    credits: 20,
    category: 'wood',
  });
  expect(summary.useTextureTaskSummary('owner').count).toBe(0);
  expect(summary.useTextureTaskSummary('owner').hasUnread).toBe(false);
});
