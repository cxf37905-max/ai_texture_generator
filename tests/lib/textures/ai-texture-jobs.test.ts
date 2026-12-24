// biome-ignore-all lint/suspicious/noExplicitAny: 内存查询对象模拟 Drizzle 接口，验证任务与扣费边界。
import { beforeEach, describe, expect, it, vi } from 'vitest';

const fixture = vi.hoisted(() => {
  const rows = new Map<string, any>();
  const table = new Proxy({}, { get: (_, key) => String(key) });
  let transactionTail = Promise.resolve();
  const db: any = {
    transaction: async (run: any) => {
      const previous = transactionTail;
      let release!: () => void;
      transactionTail = new Promise<void>((resolve) => {
        release = resolve;
      });
      await previous;
      const snapshot = structuredClone([...rows]);
      try {
        return await run(db);
      } catch (error) {
        rows.clear();
        for (const [id, row] of snapshot) rows.set(id, row);
        throw error;
      } finally {
        release();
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
        where: (predicate: any) => {
          const matches = [...rows.values()]
            .filter(predicate)
            .map((row) => structuredClone(row));
          return Object.assign(Promise.resolve(matches), {
            limit: async () => matches,
          });
        },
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
    prepare: vi.fn(),
    screen: vi.fn(),
    charge: vi.fn(),
    refund: vi.fn(),
    submit: vi.fn(),
    read: vi.fn(),
    archive: vi.fn(),
    receipt: vi.fn(),
    writeFailures: 0,
  };
});

describe('相同内容的任务先确认，再扣分', () => {
  const secondId = '9a5adbfc-32d0-4f0a-a11c-c60d4ab16fb4';
  it.each([
    'submitting',
    'queued',
    'saving',
  ])('%s 的相同内容不能直接新建或扣分，也不会把提醒重试三次', async (status) => {
    await createAiTextureJob('owner', input);
    fixture.rows.get(input.id).status = status;
    await expect(
      createAiTextureJob('owner', { ...input, id: secondId })
    ).rejects.toMatchObject({ taskId: input.id });
    expect(fixture.rows.size).toBe(1);
    expect(fixture.charge).toHaveBeenCalledTimes(1);
    expect(fixture.submit).toHaveBeenCalledTimes(1);
    expect(fixture.prepare).toHaveBeenCalledTimes(2);
    expect(fixture.refund).not.toHaveBeenCalled();
  });
  it('两个页面同时发送相同内容的不同编号，也只创建一个，另一笔必须确认', async () => {
    const results = await Promise.allSettled([
      createAiTextureJob('owner', input),
      createAiTextureJob('owner', { ...input, id: secondId }),
    ]);
    expect(
      results.filter((result) => result.status === 'fulfilled')
    ).toHaveLength(1);
    expect(
      results.filter((result) => result.status === 'rejected')
    ).toHaveLength(1);
    expect(fixture.rows.size).toBe(1);
    expect(fixture.charge).toHaveBeenCalledTimes(1);
    expect(fixture.submit).toHaveBeenCalledTimes(1);
  });
  it('确认后重发同一个任务编号，仍只多扣一份和多调用一次', async () => {
    await createAiTextureJob('owner', input);
    await createAiTextureJob(
      'owner',
      { ...input, id: secondId },
      undefined,
      true
    );
    await createAiTextureJob(
      'owner',
      { ...input, id: secondId },
      undefined,
      true
    );
    expect(fixture.rows.size).toBe(2);
    expect(fixture.charge).toHaveBeenCalledTimes(2);
    expect(fixture.submit).toHaveBeenCalledTimes(2);
  });
  it.each([
    'completed',
    'failed',
  ])('旧任务已 %s 时，相同内容可以正常再生成', async (status) => {
    await createAiTextureJob('owner', input);
    fixture.rows.get(input.id).status = status;
    await createAiTextureJob('owner', { ...input, id: secondId });
    expect(fixture.charge).toHaveBeenCalledTimes(2);
    expect(fixture.submit).toHaveBeenCalledTimes(2);
  });
  it('换提示词、生成方式、类别或账号不误拦', async () => {
    await createAiTextureJob('owner', input);
    await createAiTextureJob('owner', {
      ...input,
      id: secondId,
      prompt: 'Different stone',
    });
    await createAiTextureJob(
      'owner',
      { ...input, id: 'fa47079c-437d-4c17-8a41-8d2992ff6806', method: 'image' },
      new File(['image'], 'image.png')
    );
    await createAiTextureJob('owner', {
      ...input,
      id: '45555e1c-3b3b-4af6-8567-f1299c0ff37c',
      category: 'stone',
    });
    await createAiTextureJob('other-owner', {
      ...input,
      id: 'c426f0a1-8b99-476a-b123-ae69b6ff2823',
    });
    expect(fixture.submit).toHaveBeenCalledTimes(5);
  });
  it('同名不同图片正常生成，改名但内容相同的图片仍提醒', async () => {
    const imageInput = { ...input, method: 'image' as const };
    await createAiTextureJob(
      'owner',
      imageInput,
      new File(['photo-a'], 'same.png')
    );
    await createAiTextureJob(
      'owner',
      { ...imageInput, id: secondId },
      new File(['photo-b'], 'same.png')
    );
    await expect(
      createAiTextureJob(
        'owner',
        { ...imageInput, id: 'fa47079c-437d-4c17-8a41-8d2992ff6806' },
        new File(['photo-a'], 'renamed.png')
      )
    ).rejects.toMatchObject({ taskId: input.id });
    expect(fixture.charge).toHaveBeenCalledTimes(2);
    expect(fixture.submit).toHaveBeenCalledTimes(2);
  });
  it('最新任务内容不同，也能找到较早仍在生成的相同任务', async () => {
    await createAiTextureJob('owner', input);
    await createAiTextureJob('owner', {
      ...input,
      id: secondId,
      prompt: 'A different task',
    });
    await expect(
      createAiTextureJob('owner', {
        ...input,
        id: 'fa47079c-437d-4c17-8a41-8d2992ff6806',
      })
    ).rejects.toMatchObject({ taskId: input.id });
    expect(fixture.submit).toHaveBeenCalledTimes(2);
  });
  it('确认重复生成也不能绕过积分不足，创建失败完整回滚', async () => {
    await createAiTextureJob('owner', input);
    fixture.charge.mockRejectedValueOnce(new Error('Insufficient credits'));
    await expect(
      createAiTextureJob('owner', { ...input, id: secondId }, undefined, true)
    ).rejects.toThrow('Insufficient credits');
    expect(fixture.rows.size).toBe(1);
    expect(fixture.submit).toHaveBeenCalledTimes(1);
    expect(fixture.refund).not.toHaveBeenCalled();
  });
});

vi.mock('server-only', () => ({}));
vi.mock('@/lib/textures/texture-safety', () => ({
  screenTexturePrompt: fixture.screen,
  recordTextureOutput: vi.fn(),
  TextureSafetyError: class extends Error {},
}));
vi.mock('@/db', () => ({ getDb: async () => fixture.db }));
vi.mock('@/db/schema', () => ({ textureGeneration: fixture.table }));
vi.mock('drizzle-orm', () => ({
  inArray: (key: string, values: unknown[]) => (row: any) =>
    values.includes(row[key]),
  isNull: (key: string) => (row: any) => row[key] == null,
  eq: (key: string, value: unknown) => (row: any) => row[key] === value,
  and:
    (...predicates: any[]) =>
    (row: any) =>
      predicates.every((predicate) => predicate(row)),
  sql: () => (row: any) => ['submitting', 'queued'].includes(row.status),
}));
vi.mock('@/credits/credit-lock', () => ({ lockUserCredits: async () => {} }));
vi.mock('@/credits/generation-credits', () => ({
  chargeGenerationCredits: fixture.charge,
  settleGenerationCredits: fixture.refund,
}));
vi.mock('@/lib/textures/ai-texture-config', async () => {
  const { aiTextureCredits } = await import(
    '@/lib/textures/ai-texture-pricing'
  );
  return { aiTextureCost: aiTextureCredits, requireFalKey: () => 'test-key' };
});
vi.mock('@/lib/textures/fal-texture-provider', () => ({
  prepareFalTexture: fixture.prepare,
  submitFalTexture: fixture.submit,
  readFalTexture: fixture.read,
  isTerminalFalFailure: (error: Error) => error.message === 'terminal',
}));
vi.mock('@/lib/textures/fal-texture-webhook-url', () => ({
  falTextureWebhookUrl: () => 'https://test.example/api/webhooks/fal/test',
}));
vi.mock('@/lib/textures/ai-texture-storage', () => ({
  aiTextureStorage: () => ({ getObjectJSON: fixture.receipt }),
  archiveAiTextureMaps: fixture.archive,
}));

import {
  createAiTextureJob,
  receiveFalTextureCallback,
  findAiTextureJob,
  refreshAiTextureJob,
} from '@/lib/textures/ai-texture-jobs';

const input = {
  id: '0b193cf2-d709-4302-ae91-b4c4c09f27ef',
  method: 'description' as const,
  resolution: 2048 as const,
  category: 'wood' as const,
  prompt: 'Oak wood',
};

beforeEach(() => {
  fixture.rows.clear();
  fixture.screen.mockResolvedValue('REQ_allowed');
  vi.clearAllMocks();
  fixture.prepare.mockResolvedValue({ prompt: 'prepared' });
  fixture.charge.mockResolvedValue(undefined);
  fixture.refund.mockResolvedValue(true);
  fixture.submit.mockResolvedValue('provider-request');
  fixture.read.mockResolvedValue(null);
  fixture.archive.mockImplementation(async (_id, maps) => maps);
});

describe('AI 材质任务的积分和重试', () => {
  it('安全检查失败时不上传素材、不扣积分、不提交生成', async () => {
    fixture.screen.mockRejectedValue(new Error('Blocked'));
    await expect(createAiTextureJob('owner', input)).rejects.toThrow('Blocked');
    expect(fixture.screen).toHaveBeenCalledTimes(1);
    expect(fixture.prepare).not.toHaveBeenCalled();
    expect(fixture.charge).not.toHaveBeenCalled();
    expect(fixture.submit).not.toHaveBeenCalled();
    expect(fixture.rows.size).toBe(0);
  });
  it.each([
    ['description', 1024, 5],
    ['description', 2048, 15],
    ['image', 1024, 5],
    ['image', 2048, 15],
    ['photo', 1024, 10],
    ['photo', 2048, 20],
  ] as const)('%s的%i分辨率只扣一次%i积分，失败沿用原消费撤销', async (method, resolution, credits) => {
    const selected = { ...input, method, resolution };
    const job = await createAiTextureJob('owner', selected);
    await createAiTextureJob('owner', selected);
    expect(job.credits).toBe(credits);
    expect(fixture.charge).toHaveBeenCalledTimes(1);
    expect(fixture.charge).toHaveBeenCalledWith(
      expect.objectContaining({ credits, taskId: input.id })
    );
    expect(fixture.submit).toHaveBeenCalledTimes(1);
    await receiveFalTextureCallback(input.id, 'provider-request', true);
    await receiveFalTextureCallback(input.id, 'provider-request', true);
    expect(fixture.refund).toHaveBeenCalledTimes(1);
    expect(fixture.refund).toHaveBeenCalledWith(
      expect.objectContaining({ taskId: input.id, status: 'failed' })
    );
  });
  it('1K和2K是不同任务输入，同一任务编号不得切换分辨率重新提交', async () => {
    const lowResolution = { ...input, resolution: 1024 as const };
    const first = await createAiTextureJob('owner', lowResolution);
    expect(first.resolution).toBe(1024);
    expect(fixture.prepare).toHaveBeenCalledWith(
      'description',
      input.prompt,
      undefined,
      1024
    );
    await createAiTextureJob('owner', lowResolution);
    await expect(createAiTextureJob('owner', input)).rejects.toThrow(
      'does not match'
    );
    expect(fixture.charge).toHaveBeenCalledTimes(1);
    expect(fixture.submit).toHaveBeenCalledTimes(1);
    await createAiTextureJob('owner', {
      ...input,
      id: '9a5adbfc-32d0-4f0a-a11c-c60d4ab16fb4',
    });
    expect(fixture.charge).toHaveBeenCalledTimes(2);
    expect(fixture.submit).toHaveBeenCalledTimes(2);
  });
  it('复用模板的扣费函数，与任务记录一起提交，重发同一个任务不重复付费', async () => {
    await createAiTextureJob('owner', input);
    const repeated = await createAiTextureJob('owner', input);
    expect(repeated.status).toBe('queued');
    expect(fixture.charge).toHaveBeenCalledTimes(1);
    expect(fixture.charge).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'owner',
        credits: 15,
        taskId: input.id,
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
  it('提交断网仅保留生成中，平台明确失败回调才退一次积分', async () => {
    fixture.submit.mockRejectedValue(new Error('offline'));
    const failed = await createAiTextureJob('owner', input);
    expect(failed.status).toBe('submitting');
    expect(fixture.refund).not.toHaveBeenCalled();
    await receiveFalTextureCallback(input.id, 'callback-request', true);
    await receiveFalTextureCallback(input.id, 'callback-request', true);
    await createAiTextureJob('owner', input);
    expect(fixture.refund).toHaveBeenCalledTimes(1);
    expect(fixture.refund).toHaveBeenCalledWith(
      expect.objectContaining({
        taskId: input.id,
        status: 'failed',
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
  it('失败撤销扣分出错时，任务失败状态一起回滚，之后可以重试', async () => {
    const job = await createAiTextureJob('owner', input);
    fixture.read.mockRejectedValue(new Error('terminal'));
    fixture.refund.mockRejectedValueOnce(new Error('撤销失败'));
    await expect(refreshAiTextureJob(job)).rejects.toThrow('撤销失败');
    expect((await findAiTextureJob(input.id, 'owner'))?.status).toBe('queued');
    await refreshAiTextureJob(job);
    expect((await findAiTextureJob(input.id, 'owner'))?.status).toBe('failed');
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
  it.each([
    1, 2,
  ])('发送前内部准备失败 %s 次仍可恢复，不重复调用生成或扣分', async (failures) => {
    for (let attempt = 0; attempt < failures; attempt++)
      fixture.prepare.mockRejectedValueOnce(new Error('内部暂时错误'));
    fixture.prepare.mockResolvedValueOnce({ prompt: 'prepared' });
    await createAiTextureJob('owner', input);
    expect(fixture.prepare).toHaveBeenCalledTimes(failures + 1);
    expect(fixture.submit).toHaveBeenCalledTimes(1);
    expect(fixture.charge).toHaveBeenCalledTimes(1);
  });
  it('准备连续三次失败且尚未提交平台，不创建任务、不扣分或返还', async () => {
    fixture.prepare.mockRejectedValue(new Error('仍然失败'));
    await expect(createAiTextureJob('owner', input)).rejects.toThrow(
      '仍然失败'
    );
    expect(fixture.prepare).toHaveBeenCalledTimes(3);
    expect(fixture.rows.size).toBe(0);
    expect(fixture.submit).not.toHaveBeenCalled();
    expect(fixture.charge).not.toHaveBeenCalled();
    expect(fixture.refund).not.toHaveBeenCalled();
    fixture.prepare.mockReset().mockResolvedValue({ prompt: 'prepared' });
  });
  it.each([
    6, 60, 1440,
  ])('未收到回执 %s 分钟后仍生成中，只查回执不退款不重发', async (minutes) => {
    fixture.submit.mockRejectedValueOnce(new Error('响应丢失'));
    const job = await createAiTextureJob('owner', input);
    job.createdAt = new Date(Date.now() - minutes * 60000);
    fixture.receipt.mockResolvedValue(null);
    expect((await refreshAiTextureJob(job)).status).toBe('submitting');
    expect(fixture.submit).toHaveBeenCalledTimes(1);
    expect(fixture.refund).not.toHaveBeenCalled();
  });
  it('解析到缺图或无效结果，不能冒充平台失败退款', async () => {
    const job = await createAiTextureJob('owner', input);
    fixture.read.mockRejectedValue(new Error('生成结果缺少贴图：normal'));
    await expect(refreshAiTextureJob(job)).rejects.toThrow('check generation');
    expect(fixture.refund).not.toHaveBeenCalled();
    expect((await findAiTextureJob(input.id, 'owner'))?.status).toBe('queued');
  });
  it('回调成功后即使重复收到失败通知，也不能退成功任务的积分', async () => {
    const job = await createAiTextureJob('owner', input);
    fixture.read.mockResolvedValue({
      color: 'color',
      normal: 'normal',
      roughness: 'roughness',
      height: 'height',
      metalness: 'metalness',
    });
    await refreshAiTextureJob(job);
    await receiveFalTextureCallback(input.id, 'provider-request', true);
    expect(fixture.refund).not.toHaveBeenCalled();
    expect((await findAiTextureJob(input.id, 'owner'))?.status).toBe(
      'completed'
    );
  });
  it('平台编号不匹配的回调不能退款', async () => {
    await createAiTextureJob('owner', input);
    await expect(
      receiveFalTextureCallback(input.id, 'different-request', true)
    ).rejects.toThrow('不一致');
    expect(fixture.refund).not.toHaveBeenCalled();
  });
  it('同一任务并发提交也只能扣一次并调用一次生成接口', async () => {
    await Promise.all([
      createAiTextureJob('owner', input),
      createAiTextureJob('owner', input),
    ]);
    expect(fixture.charge).toHaveBeenCalledTimes(1);
    expect(fixture.submit).toHaveBeenCalledTimes(1);
  });
  it('失败回调并发重复到达也只返还一次', async () => {
    await createAiTextureJob('owner', input);
    await Promise.all([
      receiveFalTextureCallback(input.id, 'provider-request', true),
      receiveFalTextureCallback(input.id, 'provider-request', true),
    ]);
    expect(fixture.refund).toHaveBeenCalledTimes(1);
  });
  it('用户确认相同内容再生成一份时创建新任务，正常再次扣费和调用接口', async () => {
    await createAiTextureJob('owner', input);
    await createAiTextureJob(
      'owner',
      {
        ...input,
        id: '9a5adbfc-32d0-4f0a-a11c-c60d4ab16fb4',
      },
      undefined,
      true
    );
    expect(fixture.submit).toHaveBeenCalledTimes(2);
    expect(fixture.charge).toHaveBeenCalledTimes(2);
  });
});
