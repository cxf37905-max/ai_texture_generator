import { beforeEach, describe, expect, it, vi } from 'vitest';

const fixtures = vi.hoisted(() => ({
  config: {
    payment: { provider: 'dodo' },
    features: { enableDatafastRevenueTrack: false },
    i18n: { defaultLocale: 'en', locales: { en: {}, zh: {} } },
  },
  locale: 'en',
  session: {
    user: {
      id: 'signed-in-user',
      name: '测试用户',
      email: 'test@example.com',
      role: 'user',
    },
  } as object | null,
  checkout: vi.fn(),
  creditCheckout: vi.fn(),
}));
vi.mock('@/config/website', () => ({ websiteConfig: fixtures.config }));
vi.mock('@/lib/server', () => ({ getSession: async () => fixtures.session }));
vi.mock('@/lib/price-plan', () => ({
  findPlanByPlanId: () => ({ id: 'starter' }),
}));
vi.mock('@/credits/server', () => ({
  getCreditPackageById: () => ({ amount: 200 }),
}));
vi.mock('next-intl/server', () => ({ getLocale: async () => fixtures.locale }));
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => undefined }),
}));
vi.mock('@/payment', () => ({
  createCheckout: fixtures.checkout,
  createCreditCheckout: fixtures.creditCheckout,
}));

import { createCheckoutAction } from '@/actions/create-checkout-session';
import { createCreditCheckoutSession } from '@/actions/create-credit-checkout-session';

beforeEach(() => {
  vi.clearAllMocks();
  fixtures.locale = 'en';
  fixtures.session = {
    user: {
      id: 'signed-in-user',
      name: '测试用户',
      email: 'test@example.com',
      role: 'user',
    },
  };
  fixtures.checkout.mockResolvedValue({
    url: 'https://example.com/checkout',
    id: 'session-1',
  });
  fixtures.creditCheckout.mockResolvedValue({
    url: 'https://example.com/checkout',
    id: 'session-1',
  });
});

describe('支付成功返回首页', () => {
  it.each([
    'dodo',
    'creem',
    'paypal',
    'waffo',
    'stripe',
  ])('%s 的订阅和积分购买都返回首页并保留支付确认', async (provider) => {
    fixtures.config.payment.provider = provider;
    await createCheckoutAction({
      userId: 'untrusted-user',
      planId: 'starter',
      priceId: 'price-1',
    });
    await createCreditCheckoutSession({
      userId: 'untrusted-user',
      packageId: 'basic',
      priceId: 'price-1',
    });
    for (const [mock, cancelPath] of [
      [fixtures.checkout, '/settings/billing'],
      [fixtures.creditCheckout, '/settings/credits'],
    ] as const) {
      expect(mock).toHaveBeenCalledTimes(1);
      const params = mock.mock.calls[0][0];
      const url = new URL(params.successUrl);
      if (provider === 'stripe') {
        expect(url.pathname).toBe('/payment');
        expect(url.searchParams.get('callback')).toBe('/');
        expect(url.searchParams.get('session_id')).toBe(
          '{CHECKOUT_SESSION_ID}'
        );
      } else {
        expect(url.pathname).toBe('/');
        expect(url.searchParams.get('payment')).toBe('syncing');
        expect(url.searchParams.get('syncId')).toBe(
          params.metadata.paymentSyncId
        );
      }
      expect(params.metadata.userId).toBe('signed-in-user');
      expect(new URL(params.cancelUrl).pathname).toBe(cancelPath);
    }
  });
  it('首页保留原来的语言前缀', async () => {
    fixtures.config.payment.provider = 'dodo';
    fixtures.locale = 'zh';
    await createCheckoutAction({
      userId: 'signed-in-user',
      planId: 'starter',
      priceId: 'price-1',
    });
    expect(
      new URL(fixtures.checkout.mock.calls[0][0].successUrl).pathname
    ).toBe('/zh/');
  });
  it('未登录时不能创建支付链接', async () => {
    fixtures.session = null;
    await createCheckoutAction({
      userId: 'untrusted-user',
      planId: 'starter',
      priceId: 'price-1',
    });
    expect(fixtures.checkout).not.toHaveBeenCalled();
  });
});
