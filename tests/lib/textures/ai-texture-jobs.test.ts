// biome-ignore-all lint/suspicious/noExplicitAny: 内存查询对象模拟 Drizzle 接口，验证任务与扣费边界。
import { beforeEach, describe, expect, it, vi } from 'vitest';

const fixture = vi.hoisted(() => {
  const rows = new Map<string, any>();
  const table = new Proxy({}, { get: (_, key) => String(key) });
  const db: any = {
    transaction: async (run: any) => {
      const snapshot = structuredClone([...rows]);
      try {
        return await run(db);
      } catch (error) {
        rows.clear();
        for (const [id, row] of snapshot) rows.set(id, row);
        throw error;
      }
    },
    insert: () => ({
      values: (value: any) => ({
        onConflictDoNothing: () => ({
          returning: async () => {
            if (rows.has(value.id)) return [];
            const row = {
              ...value,
              createdAt: new Date(),
              updatedAt: new Date(),
              maps: null,
              requestId: null,
            };
            rows.set(row.id, row);
            return [structuredClone(row)];
          },
        }),
      }),
    }),
    select: () => ({
      from: () => ({
        where: (predicate: any) => ({
          limit: async () =>
            [...rows.values()]
              .filter(predicate)
              .map((row) => structuredClone(row)),
        }),
      }),
    }),
    update: () => ({
      set: (patch: any) => ({
        where: (predicate: any) => ({
          returning: async () => {
            const matching = [...rows.values()].filter(predicate);
            matching.forEach((row) => {
              Object.assign(row, patch);
            });
            return matching.map((row) => structuredClone(row));
          },
        }),
      }),
    }),
  };
  return {
    rows,
    table,
    db,
    charge: vi.fn(),
    refund: vi.fn(),
    submit: vi.fn(),
    read: vi.fn(),
    archive: vi.fn(),
    receipt: vi.fn(),
    writeFailures: 0,
  };
});

vi.mock('server-only', () => ({}));
vi.mock('@/db', () => ({ getDb: async () => fixture.db }));
vi.mock('@/db/schema', () => ({ textureGeneration: fixture.table }));
vi.mock('drizzle-orm', () => ({
  eq: (key: string, value: unknown) => (row: any) => row[key] === value,
  and:
    (...predicates: any[]) =>
    (row: any) =>
      predicates.every((predicate) => predicate(row)),
  sql: () => (row: any) => ['submitting', 'queued'].includes(row.status),
}));
vi.mock('@/credits/credits', () => ({
  consumeCredits: fixture.charge,
  addCredits: fixture.refund,
}));
vi.mock('@/lib/textures/ai-texture-config', () => ({
  aiTextureCost: () => 2,
  requireFalKey: () => 'test-key',
}));
vi.mock('@/lib/textures/fal-texture-provider', () => ({
  submitFalTexture: fixture.submit,
  readFalTexture: fixture.read,
  isTerminalFalFailure: (error: Error) => error.message === 'terminal',
}));
vi.mock('@/lib/textures/ai-texture-storage', () => ({
  aiTextureStorage: () => ({ getObjectJSON: fixture.receipt }),
  archiveAiTextureMaps: fixture.archive,
}));

import {
  createAiTextureJob,
  findAiTextureJob,
  refreshAiTextureJob,
} from '@/lib/textures/ai-texture-jobs';

const input = {
  id: '0b193cf2-d709-4302-ae91-b4c4c09f27ef',
  method: 'description' as const,
  category: 'wood' as const,
  prompt: 'Oak wood',
};

beforeEach(() => {
  fixture.rows.clear();
  vi.clearAllMocks();
  fixture.charge.mockResolvedValue(undefined);
  fixture.refund.mockResolvedValue(true);
  fixture.submit.mockResolvedValue('provider-request');
  fixture.read.mockResolvedValue(null);
  fixture.archive.mockImplementation(async (_id, maps) => maps);
});

describe('AI 材质任务的积分和重试', () => {
  it('复用模板的扣费函数，与任务记录一起提交，重发同一个任务不重复付费', async () => {
    await createAiTextureJob('owner', input);
    const repeated = await createAiTextureJob('owner', input);
    expect(repeated.status).toBe('queued');
    expect(fixture.charge).toHaveBeenCalledTimes(1);
    expect(fixture.charge).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'owner',
        amount: 2,
        transaction: fixture.db,
      })
    );
    expect(fixture.submit).toHaveBeenCalledTimes(1);
  });
  it('积分不足时不保留任务，也不调用付费接口', async () => {
    fixture.charge.mockRejectedValue(new Error('Insufficient credits'));
    await expect(createAiTextureJob('owner', input)).rejects.toThrow(
      'Insufficient'
    );
    expect(fixture.rows.size).toBe(0);
    expect(fixture.submit).not.toHaveBeenCalled();
  });
  it('其他账号不能读取或复用任务，改变同一任务的输入也被拒绝', async () => {
    await createAiTextureJob('owner', input);
    expect(await findAiTextureJob(input.id, 'intruder')).toBeUndefined();
    await expect(createAiTextureJob('intruder', input)).rejects.toThrow(
      'does not match'
    );
    await expect(
      createAiTextureJob('owner', { ...input, prompt: 'different' })
    ).rejects.toThrow('does not match');
    expect(fixture.charge).toHaveBeenCalledTimes(1);
  });
  it('提交失败时退回积分，同一失败任务不能反复退款', async () => {
    fixture.submit.mockRejectedValue(new Error('offline'));
    const failed = await createAiTextureJob('owner', input);
    expect(failed.status).toBe('failed');
    await createAiTextureJob('owner', input);
    expect(fixture.refund).toHaveBeenCalledTimes(1);
    expect(fixture.refund).toHaveBeenCalledWith(
      expect.objectContaining({
        idempotencyKey: `texture-refund:${input.id}`,
        transaction: fixture.db,
      })
    );
  });
  it('查询进度遇到断网保留原任务，不能重新扣费或错误退款', async () => {
    const job = await createAiTextureJob('owner', input);
    fixture.read.mockRejectedValue(new Error('offline'));
    await expect(refreshAiTextureJob(job)).rejects.toThrow('retry');
    expect((await findAiTextureJob(input.id, 'owner'))?.status).toBe('queued');
    expect(fixture.refund).not.toHaveBeenCalled();
    expect(fixture.charge).toHaveBeenCalledTimes(1);
  });
  it('多次确认同一失败结果只退一次积分', async () => {
    const job = await createAiTextureJob('owner', input);
    fixture.read.mockRejectedValue(new Error('terminal'));
    await refreshAiTextureJob(job);
    await refreshAiTextureJob(job);
    expect(fixture.refund).toHaveBeenCalledTimes(1);
  });
  it('完成后读取本地任务结果，不再调用付费接口', async () => {
    const job = await createAiTextureJob('owner', input);
    fixture.read.mockResolvedValue({
      color: 'color.png',
      normal: 'normal.png',
      roughness: 'roughness.png',
      height: 'height.png',
      metalness: 'metalness.png',
    });
    const completed = await refreshAiTextureJob(job);
    await refreshAiTextureJob(completed);
    expect(completed.status).toBe('completed');
    expect(fixture.read).toHaveBeenCalledTimes(1);
    expect(fixture.charge).toHaveBeenCalledTimes(1);
  });
  it('保存失败只重存同一份生成结果，不能再调用生成接口', async () => {
    const job = await createAiTextureJob('owner', input);
    fixture.read.mockResolvedValue({
      color: 'color.png',
      normal: 'normal.png',
      roughness: 'roughness.png',
      height: 'height.png',
      metalness: 'metalness.png',
    });
    fixture.archive.mockRejectedValueOnce(new Error('R2 offline'));
    await expect(refreshAiTextureJob(job)).rejects.toThrow('R2 offline');
    const saving = await findAiTextureJob(input.id, 'owner');
    expect(saving.status).toBe('saving');
    const completed = await refreshAiTextureJob(saving);
    expect(completed.status).toBe('completed');
    expect(fixture.submit).toHaveBeenCalledTimes(1);
    expect(fixture.read).toHaveBeenCalledTimes(1);
    expect(fixture.charge).toHaveBeenCalledTimes(1);
    expect(fixture.refund).not.toHaveBeenCalled();
  });
  it('用户再次主动生成创建新任务，正常再次扣费和调用接口', async () => {
    await createAiTextureJob('owner', input);
    await createAiTextureJob('owner', {
      ...input,
      id: '9a5adbfc-32d0-4f0a-a11c-c60d4ab16fb4',
    });
    expect(fixture.submit).toHaveBeenCalledTimes(2);
    expect(fixture.charge).toHaveBeenCalledTimes(2);
  });
});
