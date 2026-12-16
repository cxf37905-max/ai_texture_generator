import { beforeEach, describe, expect, it, vi } from 'vitest';

const fixture = vi.hoisted(() => ({
  cells: [] as unknown[],
  cursor: 0,
  owner: 'user-1' as string | undefined,
  balance: 0 as number | undefined,
  refetch: vi.fn(),
  invalidate: vi.fn(),
  mutate: vi.fn(),
  toast: vi.fn(),
  beginSubmission: vi.fn(),
  settleSubmission: vi.fn(),
  animateSubmission: vi.fn(),
  loading: false,
  cache: undefined as
    | {
        active: import('@/lib/textures/ai-texture-types').AiTextureJob | null;
        latest: import('@/lib/textures/ai-texture-types').AiTextureJob | null;
      }
    | undefined,
  historyError: undefined as Error | undefined,
  historyOptions: undefined as
    | undefined
    | {
        onSuccess: (records: {
          latest: null;
          active: import('@/lib/textures/ai-texture-types').AiTextureJob | null;
        }) => void;
      },
}));

// 用可重渲染的状态槽检查异步分支，不连接账号、数据库或付费服务。
vi.mock('react', () => ({
  useState: <T>(initial: T) => {
    const index = fixture.cursor++;
    if (!(index in fixture.cells)) fixture.cells[index] = initial;
    return [
      fixture.cells[index],
      (next: T | ((previous: T) => T)) => {
        fixture.cells[index] =
          typeof next === 'function'
            ? (next as (previous: T) => T)(fixture.cells[index] as T)
            : next;
      },
    ];
  },
  useRef: <T>(initial: T) => {
    const index = fixture.cursor++;
    if (!(index in fixture.cells)) fixture.cells[index] = { current: initial };
    return fixture.cells[index];
  },
}));
vi.mock('@/lib/auth-client', () => ({
  authClient: {
    useSession: () => ({
      data: fixture.owner ? { user: { id: fixture.owner } } : null,
      isPending: false,
    }),
  },
}));
vi.mock('@/hooks/use-credits', () => ({
  creditsKeys: { all: ['credits'] },
  useCreditBalance: () => ({ data: fixture.balance, refetch: fixture.refetch }),
}));
vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: fixture.invalidate }),
}));
vi.mock('swr', () => ({
  default: (
    _key: unknown,
    _fetcher: unknown,
    options: NonNullable<typeof fixture.historyOptions>
  ) => {
    fixture.historyOptions = options;
    return {
      isLoading: fixture.loading,
      data: fixture.cache,
      mutate: fixture.mutate,
      error: fixture.historyError,
    };
  },
}));
vi.mock('@/hooks/use-texture-task-summary', () => ({
  beginTextureSubmission: fixture.beginSubmission,
  settleTextureSubmission: fixture.settleSubmission,
}));
vi.mock('@/components/texture-studio/animate-texture-submission', () => ({
  animateTextureSubmission: fixture.animateSubmission,
}));
vi.mock('sonner', () => ({ toast: { error: fixture.toast } }));

import { useAiTextureGeneration } from '@/components/texture-studio/use-ai-texture-generation';
import { useGenerationBalance } from '@/stores/generation-balance';
import type { AiTextureMethod } from '@/lib/textures/ai-texture-types';

function render(method: AiTextureMethod = 'description') {
  fixture.cursor = 0;
  return useAiTextureGeneration('wood', method);
}
const response = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status });
const fetchMock = vi.fn();
beforeEach(() => {
  vi.resetAllMocks();
  useGenerationBalance.setState({}, true);
  fixture.cells = [];
  fixture.owner = 'user-1';
  fixture.balance = 0;
  fixture.loading = false;
  fixture.cache = undefined;
  fixture.historyError = undefined;
  fixture.refetch.mockResolvedValue({ data: 0 });
  fixture.mutate.mockResolvedValue(undefined);
  vi.stubGlobal('fetch', fetchMock);
});

describe.each([
  'description',
  'image',
  'photo',
] as const)('%s 返回首页后的预览', (method) => {
  const job = {
    id: 'saved',
    status: 'completed',
    method,
    credits: 10,
    category: 'wood',
  } as const;
  it('不等后台刷新就能读取缓存的已完成材质', () => {
    fixture.cache = { active: job, latest: job };
    expect(render(method).previewJob).toEqual(job);
    expect(render(method).loadingHistory).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('查询未返回前隐藏默认模型，确认没有记录后才展示默认模型', () => {
    expect(render(method).loadingHistory).toBe(true);
    fixture.cache = { active: null, latest: null };
    expect(render(method).loadingHistory).toBe(false);
    expect(render(method).previewJob).toBeNull();
  });
  it('缓存有未完成的任务时优先展示生成中，完成后切换到新材质', () => {
    fixture.cache = {
      active: { ...job, id: 'new', status: 'queued' },
      latest: job,
    };
    expect(render(method).busy).toBe(true);
    expect(render(method).previewJob).toBeNull();
    fixture.historyOptions!.onSuccess({
      active: { ...job, id: 'new' },
      latest: null,
    });
    expect(render(method).previewJob?.id).toBe('new');
    expect(render(method).busy).toBe(false);
  });
  it('退出登录后不显示之前账号的缓存', () => {
    fixture.cache = { active: job, latest: job };
    fixture.owner = undefined;
    expect(render(method).previewJob).toBeUndefined();
  });
});

describe('点击生成后立即显示预扣余额', () => {
  const remaining = () => useGenerationBalance.getState()['user-1']?.remaining;
  it('1K 回执已到但余额还未刷新时提交 2K，旧刷新不会覆盖新余额', async () => {
    fixture.balance = 190;
    const first = Promise.withResolvers<void>();
    const second = Promise.withResolvers<void>();
    fixture.invalidate
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);
    fetchMock.mockImplementation(async (_url, options) =>
      response(202, {
        id: options.body.get('id'),
        status: 'queued',
        resolution: Number(options.body.get('resolution')),
      })
    );
    const one = render().generate(
      'description',
      '石砖',
      undefined,
      undefined,
      false,
      1024
    );
    expect(remaining()).toBe(185);
    await one;
    const two = render().generate(
      'description',
      '石砖',
      undefined,
      undefined,
      false,
      2048
    );
    expect(remaining()).toBe(170);
    first.resolve();
    await two;
    expect(remaining()).toBe(170);
    second.resolve();
    await second.promise;
    expect(remaining()).toBeUndefined();
  });
  it.each([
    400, 402, 409,
  ])('多种方式同时提交，后提交的请求先被 %i 拒绝，只撤回这一笔', async (status) => {
    fixture.balance = 190;
    const first = Promise.withResolvers<Response>();
    fetchMock
      .mockReturnValueOnce(first.promise)
      .mockResolvedValueOnce(
        response(status, { error: '拒绝', code: 'DUPLICATE_GENERATION' })
      );
    const one = render().generate(
      'description',
      '石砖',
      undefined,
      undefined,
      false,
      1024
    );
    const two = render('photo').generate(
      'photo',
      '木纹',
      undefined,
      undefined,
      false,
      2048
    );
    expect(remaining()).toBe(165);
    await two;
    expect(remaining()).toBe(185);
    first.resolve(response(202, { id: 'first', status: 'queued' }));
    await one;
    expect(remaining()).toBeUndefined();
  });
});

describe('生成前检查积分与套餐弹窗', () => {
  it.each([
    ['description', 1024, 5],
    ['description', 2048, 15],
    ['image', 1024, 5],
    ['image', 2048, 15],
    ['photo', 1024, 10],
    ['photo', 2048, 20],
  ] as const)('%s的%i档按%i积分提前打开套餐，不提交付费请求', async (method, resolution, credits) => {
    fixture.balance = credits - 1;
    await render(method).generate(
      method,
      '石砖',
      undefined,
      undefined,
      false,
      resolution
    );
    expect(render(method).creditShortfall?.requiredCredits).toBe(credits);
    expect(useGenerationBalance.getState()['user-1']).toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it.each([
    ['description', 1024, 5],
    ['description', 2048, 15],
    ['image', 1024, 5],
    ['image', 2048, 15],
    ['photo', 1024, 10],
    ['photo', 2048, 20],
  ] as const)('%s的%i档余额恰好%i积分时可提交，费用不由客户端传入', async (method, resolution, credits) => {
    fixture.balance = credits;
    fetchMock.mockImplementation(async (_url, options) =>
      response(202, {
        id: options.body.get('id'),
        status: 'queued',
        method,
        resolution,
        credits,
      })
    );
    await render(method).generate(
      method,
      '石砖',
      undefined,
      undefined,
      false,
      resolution
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1].body.get('resolution')).toBe(
      String(resolution)
    );
    expect(fetchMock.mock.calls[0][1].body.has('credits')).toBe(false);
    expect(render(method).creditShortfall).toBeNull();
  });
  it('平台已接收时立刻显示生成中并刷新余额，不被后续慢查询挡住', async () => {
    fixture.balance = 100;
    let finish!: () => void;
    fixture.mutate.mockReturnValue(
      new Promise<void>((resolve) => {
        finish = resolve;
      })
    );
    fetchMock.mockResolvedValue(
      response(202, { id: 'task-1', status: 'queued' })
    );
    const pending = render().generate('description', '石砖');
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(render().submitting).toBe(false);
    expect(render().activeJob?.id).toBe('task-1');
    expect(render().busy).toBe(true);
    expect(fixture.invalidate).toHaveBeenCalledWith({ queryKey: ['credits'] });
    finish();
    await pending;
  });
  it('提交尚未确认时显示提交状态，收到任务后才显示可恢复的任务', async () => {
    fixture.balance = 100;
    let resolve!: (response: Response) => void;
    fetchMock.mockReturnValue(
      new Promise((done) => {
        resolve = done;
      })
    );
    const pending = render().generate('description', '石砖');
    expect(render().submitting).toBe(true);
    expect(render().activeJob).toBeUndefined();
    resolve(response(202, { id: 'task-1', status: 'queued' }));
    await pending;
    expect(render().submitting).toBe(false);
    expect(render().activeJob?.id).toBe('task-1');
    expect(render().busy).toBe(true);
  });
  it('查询进度暂时失败时，原任务仍显示生成中，不误报生成失败', () => {
    render();
    fixture.historyOptions!.onSuccess({
      latest: null,
      active: {
        id: 'running',
        status: 'queued',
        method: 'description',
        credits: 10,
        category: 'wood',
      },
    });
    fixture.historyError = new Error('暂时无法查询');
    expect(render().busy).toBe(true);
    expect(render().error).toBeNull();
  });
  it('历史记录暂时查不到时，不把查询错误显示成生成失败', () => {
    fixture.historyError = new Error('暂时无法查询');
    expect(render().error).toBeNull();
    expect(fixture.toast).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('重新打开后查询到已有任务，恢复生成进度但不再次提交或扣分', () => {
    render();
    fixture.historyOptions!.onSuccess({
      latest: null,
      active: {
        id: 'saved-task',
        status: 'queued',
        method: 'description',
        credits: 10,
        category: 'wood',
      },
    });
    expect(render().activeJob?.id).toBe('saved-task');
    expect(render().busy).toBe(true);
    expect(render().submitting).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it.each([
    'description',
    'image',
    'photo',
  ] as const)('%s 余额不足立即打开套餐，不等待旧任务或提交请求', async (method) => {
    fixture.loading = true;
    await render(method).generate(method, '石砖');
    expect(render(method).creditShortfall).toEqual({
      owner: 'user-1',
      balance: 0,
      requiredCredits: method === 'photo' ? 20 : 15,
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(fixture.refetch).not.toHaveBeenCalled();
    expect(fixture.beginSubmission).not.toHaveBeenCalled();
    expect(fixture.animateSubmission).not.toHaveBeenCalled();
    expect(render(method).busy).toBe(false);
    render(method).dismissCreditShortfall();
    expect(render(method).creditShortfall).toBeNull();
  });
  it('未登录时不发请求，也不打开支付弹窗', async () => {
    fixture.owner = undefined;
    await render().generate('description', '石砖');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(render().creditShortfall).toBeNull();
  });
  it('余额尚未读到时先查询，不足时不创建付费任务', async () => {
    fixture.balance = undefined;
    let resolve!: (value: { data: number }) => void;
    fixture.refetch.mockReturnValue(
      new Promise((done) => {
        resolve = done;
      })
    );
    const hook = render();
    const first = hook.generate('description', '石砖');
    expect(render().checking).toBe(true);
    expect(fixture.beginSubmission).toHaveBeenCalledTimes(1);
    expect(fixture.animateSubmission).toHaveBeenCalledTimes(1);
    expect(render().busy).toBe(false);
    expect(fixture.refetch).toHaveBeenCalledTimes(1);
    resolve({ data: 0 });
    await first;
    expect(fetchMock).not.toHaveBeenCalled();
    expect(render().checking).toBe(false);
    expect(fixture.settleSubmission).toHaveBeenCalledWith(
      'user-1',
      expect.any(String)
    );
    expect(render().creditShortfall?.balance).toBe(0);
  });
  it('余额查询失败显示错误，不误报余额不足或提交付费生成', async () => {
    fixture.balance = undefined;
    fixture.refetch.mockResolvedValue({ error: new Error('断网') });
    await render().generate('description', '石砖');
    expect(render().creditShortfall).toBeNull();
    expect(render().error).toContain('check your credits');
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it('提交结果返回前的连续点击只发送一次请求和动画', async () => {
    fixture.balance = 15;
    fetchMock.mockImplementation(async (_url, options) =>
      response(200, { id: options.body.get('id'), status: 'queued' })
    );
    const hook = render();
    await Promise.all([
      hook.generate('description', '石砖'),
      hook.generate('description', '石砖'),
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fixture.beginSubmission).toHaveBeenCalledTimes(1);
    expect(fixture.animateSubmission).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1].body.get('id')).toMatch(/^[\da-f-]{36}$/);
    expect(render().creditShortfall).toBeNull();
    expect(render().status).toBe('queued');
    expect(fixture.invalidate).toHaveBeenCalledWith({ queryKey: ['credits'] });
  });
  it('页面余额过时而服务器返回 402 时打开套餐，不再查询不存在的任务', async () => {
    fixture.balance = 100;
    fetchMock.mockResolvedValue(
      response(402, { error: 'You do not have enough credits.' })
    );
    await render().generate('description', '石砖');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(render().creditShortfall?.requiredCredits).toBe(15);
    expect(fixture.beginSubmission).toHaveBeenCalledTimes(1);
    expect(fixture.settleSubmission).toHaveBeenCalledWith(
      'user-1',
      expect.any(String),
      undefined
    );
    expect(render().error).toBeNull();
    expect(fixture.toast).not.toHaveBeenCalled();
  });
  it('服务器明确拒绝参数时显示错误，不重复查询或提交', async () => {
    fixture.balance = 100;
    fetchMock.mockResolvedValue(response(400, { error: 'Invalid image' }));
    await render().generate('description', '石砖');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(render().error).toBe('Invalid image');
  });
  it.each([
    'network',
    'server',
  ])('%s 结果不明时仍只按原编号查回执，绝不重发生成', async (failure) => {
    fixture.balance = 100;
    if (failure === 'network')
      fetchMock.mockRejectedValueOnce(new Error('断网'));
    else
      fetchMock.mockResolvedValueOnce(
        response(503, { error: 'Temporarily unavailable' })
      );
    fetchMock.mockResolvedValueOnce(
      response(200, { id: 'recovered', status: 'queued' })
    );
    await render().generate('description', '石砖');
    const id = fetchMock.mock.calls[0][1].body.get('id');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe(`/api/texture-generation/${id}`);
    expect(fetchMock.mock.calls[1][1]).toBeUndefined();
    expect(render().status).toBe('queued');
  });
  it('已有未完成任务也允许主动提交新任务，不等待历史查询', async () => {
    fixture.balance = 100;
    fixture.loading = true;
    render();
    fixture.historyOptions!.onSuccess({
      latest: null,
      active: {
        id: 'old',
        status: 'queued',
        method: 'description',
        credits: 10,
        category: 'wood',
      },
    });
    fetchMock.mockImplementation(async (_url, options) =>
      response(202, {
        id: options.body.get('id'),
        status: 'queued',
        method: 'description',
      })
    );
    await render().generate('description', '新的石砖');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1].method).toBe('POST');
    expect(render().activeJob?.id).not.toBe('old');
  });
  it('上一笔已记录后允许新提交，旧任务的迟到状态不能覆盖新任务', async () => {
    fixture.balance = 100;
    const replies: Array<(response: Response) => void> = [];
    fetchMock.mockImplementation(
      () => new Promise<Response>((resolve) => replies.push(resolve))
    );
    const first = render().generate('description', '任务 A');
    const oldId = fetchMock.mock.calls[0][1].body.get('id');
    replies[0](
      response(202, { id: oldId, status: 'queued', method: 'description' })
    );
    await first;
    const second = render().generate('description', '任务 B');
    const ids = fetchMock.mock.calls.map((call) => call[1].body.get('id'));
    replies[1](
      response(202, { id: ids[1], status: 'queued', method: 'description' })
    );
    await second;
    expect(render().activeJob?.id).toBe(ids[1]);
    fixture.historyOptions!.onSuccess({
      latest: null,
      active: {
        id: ids[0],
        status: 'completed',
        method: 'description',
        credits: 10,
        category: 'wood',
      },
    });
    expect(render().activeJob?.id).toBe(ids[1]);
  });
  it('提交锁不等待慢历史刷新，上一笔刷新结束也不会清掉新提交的锁', async () => {
    fixture.balance = 100;
    const replies: Array<(response: Response) => void> = [];
    fetchMock.mockImplementation(
      () => new Promise<Response>((resolve) => replies.push(resolve))
    );
    let finishHistory!: () => void;
    fixture.mutate.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        finishHistory = resolve;
      })
    );
    const first = render().generate('description', '任务 A');
    replies[0](response(202, { id: 'old', status: 'queued' }));
    await new Promise<void>((resolve) => setImmediate(resolve));
    expect(render().submitting).toBe(false);
    const second = render().generate('description', '任务 B');
    finishHistory();
    await first;
    expect(render().submitting).toBe(true);
    replies[1](response(202, { id: 'new', status: 'queued' }));
    await second;
    expect(render().activeJob?.id).toBe('new');
  });
  it('新任务因余额不足被拒绝后，原任务仍能继续更新到完成', async () => {
    fixture.balance = 100;
    render();
    const old = {
      id: 'old-task',
      status: 'queued' as const,
      method: 'description' as const,
      credits: 10,
      category: 'wood',
    };
    fixture.historyOptions!.onSuccess({ latest: null, active: old });
    fetchMock.mockResolvedValue(response(402, { error: 'Not enough credits' }));
    await render().generate('description', '新的任务');
    expect(render().creditShortfall?.requiredCredits).toBe(15);
    fixture.historyOptions!.onSuccess({
      latest: null,
      active: { ...old, status: 'completed' },
    });
    expect(render().activeJob?.id).toBe('old-task');
    expect(render().status).toBe('completed');
    expect(fixture.mutate).toHaveBeenCalled();
  });
  it('提交和查回执都断网时保留生成中，只轮询，不展示失败或再次提交', async () => {
    fixture.balance = 100;
    fetchMock.mockRejectedValue(new TypeError('网络中断'));
    await render().generate('description', '石砖');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(
      fetchMock.mock.calls.filter((call) => call[1]?.method === 'POST')
    ).toHaveLength(1);
    expect(render().status).toBe('submitting');
    expect(render().busy).toBe(true);
    expect(render().error).toBeNull();
    expect(fixture.toast).not.toHaveBeenCalled();
  });
  it('账号切换后隐藏前一个账号的余额不足弹窗', async () => {
    await render().generate('description', '石砖');
    fixture.owner = 'user-2';
    expect(render().creditShortfall).toBeNull();
  });
  it('重复提醒不查询回执、不当成失败，也不自动再发请求；确认后仅发一次新提交', async () => {
    fixture.balance = 100;
    fetchMock.mockResolvedValueOnce(
      response(409, {
        code: 'DUPLICATE_GENERATION',
        error: 'Same input is running',
      })
    );
    await render().generate('description', '石砖');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(render().duplicateInput?.prompt).toBe('石砖');
    expect(render().submitting).toBe(false);
    expect(render().error).toBeNull();
    expect(fixture.toast).not.toHaveBeenCalled();
    expect(fixture.settleSubmission).toHaveBeenCalledWith(
      'user-1',
      expect.any(String),
      undefined
    );
    fetchMock.mockResolvedValueOnce(
      response(202, { id: 'confirmed', status: 'queued' })
    );
    await render().generate('description', '石砖', undefined, undefined, true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][1].body.has('allowDuplicate')).toBe(false);
    expect(fetchMock.mock.calls[1][1].body.get('allowDuplicate')).toBe('true');
    expect(render().duplicateInput).toBeNull();
    expect(render().submitting).toBe(false);
  });
  it('取消重复提醒和切换账号都不继续创建任务', async () => {
    fixture.balance = 100;
    fetchMock.mockResolvedValue(
      response(409, { code: 'DUPLICATE_GENERATION' })
    );
    await render().generate('description', '石砖');
    render().dismissDuplicate();
    expect(render().duplicateInput).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await render().generate('description', '石砖');
    fixture.owner = 'user-2';
    expect(render().duplicateInput).toBeNull();
  });
  it('页面已知同内容任务仍在生成时立即提醒，不发请求、不增加数量或动画', async () => {
    fixture.balance = 100;
    fetchMock.mockResolvedValue(
      response(202, {
        id: 'original',
        status: 'queued',
        method: 'description',
        category: 'wood',
        prompt: '石砖',
      })
    );
    await render().generate('description', '石砖');
    await render().generate('description', ' 石砖 ');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fixture.beginSubmission).toHaveBeenCalledTimes(1);
    expect(fixture.animateSubmission).toHaveBeenCalledTimes(1);
    expect(render().duplicateInput?.prompt).toBe(' 石砖 ');
  });
});
