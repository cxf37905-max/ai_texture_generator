import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createTranslator } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import messages from '../../../messages/en.json';
import type { PricePlan } from '@/payment/types';

const fixture = vi.hoisted(() => ({
  plans: {} as Record<string, PricePlan>,
  selection: 'month',
  buttons: [] as {
    userId: string;
    planId: string;
    priceId: string;
    beforeCheckout: () => Promise<void>;
  }[],
}));
vi.stubGlobal('React', React);
vi.mock('react', async (original) => ({
  ...(await original<typeof React>()),
  useState: () => [fixture.selection, vi.fn()],
}));
vi.mock('next-intl', async (original) => ({
  ...(await original<typeof import('next-intl')>()),
  useTranslations: (namespace: string) =>
    createTranslator({
      locale: 'en',
      messages,
      namespace: namespace as
        | 'PricingPage'
        | 'PricingPage.CreditsDialog'
        | 'PricingPage.PricingCard',
    }),
}));
vi.mock('@/config/price-config', () => ({
  usePricePlans: () => fixture.plans,
}));
vi.mock('@/config/website', () => ({ yearlyDiscountPercent: 20 }));
vi.mock('@/components/ui/dialog', () => {
  const content = ({ children }: { children: React.ReactNode }) =>
    React.createElement('div', null, children);
  return {
    Dialog: content,
    DialogContent: content,
    DialogHeader: content,
    DialogTitle: content,
    DialogDescription: content,
  };
});
vi.mock('@/components/ui/toggle-group', () => ({
  ToggleGroup: ({ children }: { children: React.ReactNode }) =>
    React.createElement('div', null, children),
  ToggleGroupItem: ({ children }: { children: React.ReactNode }) =>
    React.createElement('button', { type: 'button' }, children),
}));
vi.mock('@/i18n/navigation', () => ({
  LocaleLink: ({
    children,
    href,
  }: {
    children: React.ReactNode;
    href: string;
  }) => React.createElement('a', { href }, children),
}));
vi.mock('@/components/pricing/create-checkout-button', () => ({
  CheckoutButton: (
    props: (typeof fixture.buttons)[number] & { children: React.ReactNode }
  ) => {
    fixture.buttons.push(props);
    return React.createElement(
      'button',
      { type: 'button', 'data-price': props.priceId },
      props.children
    );
  },
}));

import { CreditsPurchaseDialog } from '@/components/pricing/credits-purchase-dialog';
import { PaymentTypes, PlanIntervals } from '@/payment/types';

const beforeCheckout = vi.fn();
function render() {
  return renderToStaticMarkup(
    React.createElement(CreditsPurchaseDialog, {
      open: true,
      onOpenChange: vi.fn(),
      userId: 'owner',
      balance: 0,
      requiredCredits: 10,
      beforeCheckout,
    })
  );
}
beforeEach(() => {
  fixture.selection = 'month';
  fixture.buttons = [];
  fixture.plans = Object.fromEntries(
    ['starter', 'creator', 'studio'].map((id, index) => [
      id,
      {
        id,
        name: id,
        isFree: false,
        isLifetime: false,
        credits: {
          enable: true,
          amount: [200, 500, 1200][index],
          expireDays: 365,
        },
        prices: [
          {
            type: PaymentTypes.SUBSCRIPTION,
            interval: PlanIntervals.MONTH,
            priceId: `${id}-monthly`,
            amount: [990, 1990, 3990][index],
            currency: 'USD',
          },
          {
            type: PaymentTypes.SUBSCRIPTION,
            interval: PlanIntervals.YEAR,
            priceId: `${id}-yearly`,
            amount: [9500, 19100, 38300][index],
            currency: 'USD',
          },
        ],
      },
    ])
  );
});

describe('套餐弹窗复用价格配置和结账入口', () => {
  it('显示现有三个套餐的金额、每月积分和有效期', () => {
    const html = render();
    for (const label of [
      '$9.9',
      '$19.9',
      '$39.9',
      '200 credits per month',
      '500 credits per month',
      '1,200 credits per month',
      '1 year',
      'roll over monthly',
    ])
      expect(html).toContain(label);
    expect(fixture.buttons.map((button) => button.priceId)).toEqual([
      'starter-monthly',
      'creator-monthly',
      'studio-monthly',
    ]);
    for (const button of fixture.buttons) {
      expect(button.userId).toBe('owner');
      expect(button.beforeCheckout).toBe(beforeCheckout);
    }
  });
  it('切换年付后传递对应年付编号，说明积分每月发放', () => {
    fixture.selection = 'year';
    const html = render();
    expect(fixture.buttons.map((button) => button.priceId)).toEqual([
      'starter-yearly',
      'creator-yearly',
      'studio-yearly',
    ]);
    expect(html).toContain('$95');
    expect(html).toContain('Credits are added monthly for 12 months');
  });
  it('只有年付时自动选中年付，不能拿月付空价格去付款', () => {
    for (const plan of Object.values(fixture.plans))
      plan.prices = plan.prices.slice(1);
    render();
    expect(fixture.buttons).toHaveLength(3);
    expect(
      fixture.buttons.every((button) => button.priceId.endsWith('-yearly'))
    ).toBe(true);
  });
  it('隐藏停用套餐、停用价格和缺失的支付商产品编号', () => {
    fixture.plans.starter.disabled = true;
    fixture.plans.creator.prices[0].disabled = true;
    fixture.plans.studio.prices[0].priceId = '';
    render();
    expect(fixture.buttons.map((button) => button.priceId)).toEqual([
      'creator-yearly',
      'studio-yearly',
    ]);
  });
  it('没有可购买套餐时显示提示，不创建无效支付按钮', () => {
    fixture.plans = {};
    expect(render()).toContain('Plans are currently unavailable');
    expect(fixture.buttons).toHaveLength(0);
  });
});
