import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fixtures = vi.hoisted(() => ({
  effects: [] as Array<() => unknown>,
  stopped: vi.fn(),
  invalidate: vi.fn(),
  replace: vi.fn(),
  info: vi.fn(),
  errorToast: vi.fn(),
  poll: vi.fn(),
  query:
    'payment=syncing&syncId=sync-1&status=succeeded&email=test%40example.com&utm_source=checkout',
  userId: 'user-1' as string | undefined,
  synced: false,
  error: null as Error | null,
}));
vi.mock('react', () => ({
  useState: () => [null, fixtures.stopped],
  useEffect: (callback: () => unknown) => fixtures.effects.push(callback),
}));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(fixtures.query),
}));
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('@/lib/auth-client', () => ({
  authClient: {
    useSession: () => ({
      data: fixtures.userId ? { user: { id: fixtures.userId } } : null,
    }),
  },
}));
vi.mock('@/hooks/use-payment', () => ({
  useBillingPaymentSync: (...args: unknown[]) => {
    fixtures.poll(...args);
    return { data: fixtures.synced, error: fixtures.error };
  },
}));
vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: fixtures.invalidate }),
}));
vi.mock('sonner', () => ({
  toast: { info: fixtures.info, error: fixtures.errorToast },
}));

import { PaymentReturnSync } from '@/components/payment/payment-return-sync';

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  fixtures.effects.length = 0;
  fixtures.synced = false;
  fixtures.error = null;
  fixtures.userId = 'user-1';
  fixtures.query =
    'payment=syncing&syncId=sync-1&status=succeeded&email=test%40example.com&utm_source=checkout';
  fixtures.invalidate.mockResolvedValue(undefined);
  vi.stubGlobal('window', {
    location: { href: `http://localhost:3000/?${fixtures.query}#tool` },
    history: { replaceState: fixtures.replace },
    setTimeout,
    clearTimeout,
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function effects() {
  PaymentReturnSync();
  for (const effect of fixtures.effects) effect();
  await Promise.resolve();
  await Promise.resolve();
}

describe('首页收到支付返回后的入账确认', () => {
  it('URL 写成功也不能当成入账，继续等待服务器确认', async () => {
    await effects();
    expect(fixtures.poll).toHaveBeenCalledWith(
      'user-1',
      'sync-1',
      expect.objectContaining({ enabled: true })
    );
    expect(fixtures.invalidate).not.toHaveBeenCalled();
    expect(fixtures.replace).not.toHaveBeenCalled();
  });
  it('服务器确认后刷新积分和套餐，清除付款参数并保留其他参数', async () => {
    fixtures.synced = true;
    await effects();
    expect(fixtures.invalidate).toHaveBeenCalledWith({ queryKey: ['credits'] });
    expect(fixtures.invalidate).toHaveBeenCalledWith({ queryKey: ['payment'] });
    expect(fixtures.replace).toHaveBeenCalledWith(
      null,
      '',
      '/?utm_source=checkout#tool'
    );
  });
  it('普通访问首页或尚未登录时不查询支付进度', async () => {
    fixtures.query = '';
    await effects();
    expect(fixtures.poll.mock.calls[0][2]).toMatchObject({ enabled: false });
    expect(fixtures.invalidate).not.toHaveBeenCalled();
  });
  it('超时或确认失败有提示，不伪造支付成功', async () => {
    await effects();
    await vi.advanceTimersByTimeAsync(60000);
    expect(fixtures.info).toHaveBeenCalledWith('paymentSyncDelayed');
    expect(fixtures.invalidate).not.toHaveBeenCalled();
    fixtures.effects.length = 0;
    fixtures.error = new Error('服务器确认失败');
    await effects();
    expect(fixtures.errorToast).toHaveBeenCalledWith('服务器确认失败');
  });
});
