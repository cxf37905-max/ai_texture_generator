import { beforeEach, describe, expect, it, vi } from 'vitest';

const fixtures = vi.hoisted(() => {
  const constructions: string[] = [];
  const checkouts: Array<{ provider: string; parameters: unknown }> = [];
  const callbacks: Array<{ provider: string; parameters: unknown[] }> = [];
  const portals: Array<{ provider: string; parameters: unknown }> = [];
  const configuration = { payment: { provider: 'dodo' } };
  const plan = {
    id: 'starter',
    disabled: false,
    prices: [{ priceId: 'dodo_starter_month', disabled: false }],
  };
  const providerClass = (provider: string) =>
    class {
      constructor() {
        constructions.push(provider);
      }
      getProviderName() {
        return provider;
      }
      async createCheckout(parameters: unknown) {
        checkouts.push({ provider, parameters });
        return {
          id: 'checkout-test',
          url: `https://${provider}.example/checkout`,
        };
      }
      async handleWebhookEvent(...parameters: unknown[]) {
        callbacks.push({ provider, parameters });
      }
      async createCustomerPortal(parameters: unknown) {
        portals.push({ provider, parameters });
        return { url: `https://${provider}.example/portal` };
      }
    };
  return {
    constructions,
    checkouts,
    callbacks,
    portals,
    configuration,
    plan,
    providerClass,
  };
});
vi.mock('@/config/website', () => ({
  websiteConfig: fixtures.configuration,
  findPaymentPriceKey: (id: string) =>
    id ? { provider: id.split('_')[0], key: 'starterMonthly' } : null,
}));
vi.mock('@/lib/price-plan', () => ({
  findPlanByPlanId: (id: string) =>
    id === fixtures.plan.id ? fixtures.plan : undefined,
}));
vi.mock('@/payment/provider/dodo', () => ({
  DodoProvider: fixtures.providerClass('dodo'),
}));
vi.mock('@/payment/provider/stripe', () => ({
  StripeProvider: fixtures.providerClass('stripe'),
}));
vi.mock('@/payment/provider/creem', () => ({
  CreemProvider: fixtures.providerClass('creem'),
}));
vi.mock('@/payment/provider/paypal', () => ({
  PaypalProvider: fixtures.providerClass('paypal'),
}));
vi.mock('@/payment/provider/waffo', () => ({
  WaffoProvider: fixtures.providerClass('waffo'),
}));

const providers = ['dodo', 'stripe', 'creem', 'paypal', 'waffo'] as const;
const parameters = () => ({
  planId: 'starter',
  priceId: fixtures.plan.prices[0].priceId,
  customerEmail: 'buyer@example.com',
});

beforeEach(() => {
  vi.resetModules();
  fixtures.constructions.length = 0;
  fixtures.checkouts.length = 0;
  fixtures.callbacks.length = 0;
  fixtures.portals.length = 0;
  fixtures.configuration.payment.provider = 'dodo';
  fixtures.plan.disabled = false;
  fixtures.plan.prices[0] = { priceId: 'dodo_starter_month', disabled: false };
});

describe('新收款与旧支付商回调的独立路由', () => {
  it.each(
    providers
  )('新订单只交给当前选中的 %s，不初始化其他支付商', async (selected) => {
    fixtures.configuration.payment.provider = selected;
    fixtures.plan.prices[0].priceId = `${selected}_starter_month`;
    const { createCheckout } = await import('@/payment');
    await createCheckout(parameters());
    expect(fixtures.constructions).toEqual([selected]);
    expect(fixtures.checkouts).toEqual([
      { provider: selected, parameters: parameters() },
    ]);
  });

  const switches = providers.flatMap((original) =>
    providers.map((selected) => ({ original, selected }))
  );
  it.each(
    switches
  )('$original → $selected：旧消息始终交给原支付商，不受新收款选择影响', async ({
    original,
    selected,
  }) => {
    fixtures.configuration.payment.provider = selected;
    const { handleWebhookEvent, createCustomerPortal } = await import(
      '@/payment'
    );
    const headers = new Headers({ 'webhook-id': 'simulated-event' });
    const events = ['cancel', 'uncancel', 'renew', 'payment-success', 'refund'];
    for (const event of events)
      await handleWebhookEvent(
        JSON.stringify({ event }),
        'test-signature',
        original,
        headers
      );
    expect(fixtures.constructions).toEqual(events.map(() => original));
    expect(fixtures.callbacks).toEqual(
      events.map((event) => ({
        provider: original,
        parameters: [JSON.stringify({ event }), 'test-signature', headers],
      }))
    );
    expect(fixtures.checkouts).toHaveLength(0);
    const portalParameters = {
      customerId: 'old-customer',
      returnUrl: 'https://example.com/settings/billing',
    };
    await createCustomerPortal(portalParameters, original);
    expect(fixtures.portals).toEqual([
      { provider: original, parameters: portalParameters },
    ]);
  });

  it('未配置新收款产品时，先报具体配置错误，不调用支付商接口', async () => {
    fixtures.configuration.payment.provider = 'stripe';
    fixtures.plan.prices[0].priceId = '';
    const { createCheckout } = await import('@/payment');
    await expect(createCheckout(parameters())).rejects.toThrow(
      '支付商 stripe，套餐 starter，价格 缺失'
    );
    expect(fixtures.constructions).toHaveLength(0);
  });

  it('不能把旧商产品编号用于新商结账，也不能购买已关闭套餐', async () => {
    fixtures.configuration.payment.provider = 'stripe';
    const { createCheckout } = await import('@/payment');
    await expect(createCheckout(parameters())).rejects.toThrow('不匹配');
    fixtures.plan.prices[0].priceId = 'stripe_starter_month';
    fixtures.plan.disabled = true;
    await expect(createCheckout(parameters())).rejects.toThrow('不可购买');
    expect(fixtures.constructions).toHaveLength(0);
  });
});
