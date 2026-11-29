import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PaymentTypes, PlanIntervals } from '@/payment/types';

const providers = ['dodo', 'stripe', 'creem', 'paypal', 'waffo'] as const;
const prefixes = {
  dodo: 'DODO_PRODUCT',
  stripe: 'STRIPE_PRICE',
  creem: 'CREEM_PRODUCT',
  paypal: 'PAYPAL_PLAN',
  waffo: 'WAFFO_PRODUCT',
};
const planIds = ['starter', 'creator', 'studio', 'pro'];

function configureProducts(configured: readonly string[] = providers) {
  for (const provider of providers)
    for (const plan of planIds)
      for (const interval of ['month', 'year'])
        vi.stubEnv(
          `NEXT_PUBLIC_${prefixes[provider]}_${plan.toUpperCase()}_${interval === 'month' ? 'MONTHLY' : 'YEARLY'}`,
          configured.includes(provider) ? `${provider}_${plan}_${interval}` : ''
        );
}

async function loadPlans(provider: string) {
  vi.stubEnv('NEXT_PUBLIC_PAYMENT_PROVIDER', provider);
  const { websiteConfig } = await import('@/config/website');
  const { paymentPriceIds } = await import('@/config/payment-prices');
  // 模板保留自己的 Pro 套餐；其他套餐只作为测试数据验证通用映射。
  for (const id of planIds) {
    if (websiteConfig.price.plans[id]) continue;
    websiteConfig.price.plans[id] = {
      id,
      isFree: false,
      isLifetime: false,
      credits: { enable: true, amount: 200, expireDays: 30 },
      prices: ['month', 'year'].map((interval) => ({
        type: PaymentTypes.SUBSCRIPTION,
        interval:
          interval === 'year' ? PlanIntervals.YEAR : PlanIntervals.MONTH,
        priceId:
          paymentPriceIds[provider as keyof typeof paymentPriceIds][
            `${id}${interval === 'month' ? 'Monthly' : 'Yearly'}`
          ],
        amount: interval === 'month' ? 990 : 9500,
        currency: 'USD',
      })),
    };
  }
  return { websiteConfig, ...(await import('@/lib/price-plan')) };
}

beforeEach(() => {
  vi.resetModules();
  configureProducts();
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('支付商切换后的真实套餐配置与查找', () => {
  const switches = providers.flatMap((original) =>
    providers.map((selected) => [original, selected])
  );
  it.each(
    switches
  )('%s → %s：新收款编号与原订阅编号都能识别相同套餐和周期', async (original, selected) => {
    const configuration = await loadPlans(selected);
    for (const plan of planIds)
      for (const interval of ['month', 'year']) {
        const currentId = `${selected}_${plan}_${interval}`;
        const originalId = `${original}_${plan}_${interval}`;
        expect(configuration.findPlanByPriceId(originalId)?.id).toBe(plan);
        expect(configuration.findConfiguredPriceById(originalId)).toMatchObject(
          { priceId: originalId, interval }
        );
        expect(configuration.findPriceInPlan(plan, currentId)?.priceId).toBe(
          currentId
        );
        if (original !== selected)
          expect(
            configuration.findPriceInPlan(plan, originalId)
          ).toBeUndefined();
      }
  });

  it('只配置 Dodo 时，其他四家全部留空也不影响 Dodo 的套餐和周期', async () => {
    configureProducts(['dodo']);
    const configuration = await loadPlans('dodo');
    for (const plan of planIds)
      for (const interval of ['month', 'year'])
        expect(
          configuration.findConfiguredPriceById(`dodo_${plan}_${interval}`)
            ?.interval
        ).toBe(interval);
    expect(configuration.findPlanByPriceId('')).toBeUndefined();
    expect(configuration.findConfiguredPriceById('')).toBeUndefined();
  });

  it('新支付商未配置产品时，原 Dodo 订阅仍能识别，不能把空编号当新产品', async () => {
    configureProducts(['dodo']);
    const configuration = await loadPlans('stripe');
    for (const plan of planIds)
      for (const interval of ['month', 'year']) {
        expect(
          configuration.findConfiguredPriceById(`dodo_${plan}_${interval}`)
        ).toMatchObject({ priceId: `dodo_${plan}_${interval}`, interval });
        expect(
          configuration
            .findPlanByPlanId(plan)
            ?.prices.find((price) => price.interval === interval)?.priceId
        ).toBe('');
      }
  });

  it('未知编号不能猜成其他套餐，当前编号识别保留原价格和配置', async () => {
    const configuration = await loadPlans('dodo');
    expect(configuration.findPlanByPriceId('missing-product')).toBeUndefined();
    expect(
      configuration.findConfiguredPriceById('missing-product')
    ).toBeUndefined();
    const configured = configuration.findPlanByPlanId('pro')!.prices[0];
    expect(configuration.findConfiguredPriceById(configured.priceId)).toBe(
      configured
    );
  });
});
