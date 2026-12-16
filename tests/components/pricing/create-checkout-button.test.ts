import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const fixture = vi.hoisted(() => ({
  checkout: vi.fn(),
  callback: undefined as
    | undefined
    | ((metadata: Record<string, string>) => Promise<unknown>),
}));
vi.stubGlobal('React', React);
vi.mock('@/actions/create-checkout-session', () => ({
  createCheckoutAction: fixture.checkout,
}));
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('@/components/shared/base-checkout-button', () => ({
  BaseCheckoutButton: ({
    onCheckout,
  }: {
    onCheckout: NonNullable<typeof fixture.callback>;
  }) => {
    fixture.callback = onCheckout;
    return null;
  },
}));
import { CheckoutButton } from '@/components/pricing/create-checkout-button';
beforeEach(() => {
  vi.resetAllMocks();
  fixture.checkout.mockResolvedValue({
    data: {
      success: true,
      data: { url: 'https://checkout.example.com/session' },
    },
  });
});
describe('结账前保存生成输入', () => {
  it('保存完成后才调用原结账动作，保留套餐编号和推荐来源信息', async () => {
    const events: string[] = [];
    fixture.checkout.mockImplementation(async (input) => {
      events.push('checkout');
      expect(input).toMatchObject({
        userId: 'owner',
        planId: 'starter',
        priceId: 'monthly',
        metadata: { referral: 'a' },
      });
      return {
        data: {
          success: true,
          data: { url: 'https://checkout.example.com/session' },
        },
      };
    });
    renderToStaticMarkup(
      React.createElement(CheckoutButton, {
        userId: 'owner',
        planId: 'starter',
        priceId: 'monthly',
        beforeCheckout: async () => {
          events.push('saved');
        },
      })
    );
    expect(await fixture.callback!({ referral: 'a' })).toEqual({
      url: 'https://checkout.example.com/session',
    });
    expect(events).toEqual(['saved', 'checkout']);
  });
  it('保存失败时不跳走、不创建收银台，让原输入留在页面', async () => {
    renderToStaticMarkup(
      React.createElement(CheckoutButton, {
        userId: 'owner',
        planId: 'starter',
        priceId: 'monthly',
        beforeCheckout: async () => {
          throw new Error('保存失败');
        },
      })
    );
    await expect(fixture.callback!({})).rejects.toThrow('保存失败');
    expect(fixture.checkout).not.toHaveBeenCalled();
  });
  it('原价格页面不传保存回调时保持原结账逻辑', async () => {
    renderToStaticMarkup(
      React.createElement(CheckoutButton, {
        userId: 'owner',
        planId: 'starter',
        priceId: 'monthly',
      })
    );
    await fixture.callback!({});
    expect(fixture.checkout).toHaveBeenCalledWith({
      userId: 'owner',
      planId: 'starter',
      priceId: 'monthly',
      metadata: undefined,
    });
  });
});
