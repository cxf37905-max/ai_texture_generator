import React, { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider } from 'next-intl';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import messages from '../../../messages/en.json';
import type { AdminOrder } from '@/payment/admin/order-types';

const fixtures = vi.hoisted(() => ({
  orders: [] as AdminOrder[],
  mutate: vi.fn(),
  clicks: [] as Array<() => void>,
}));
vi.stubGlobal('React', React);
vi.mock('@/hooks/use-admin-user-orders', () => ({
  useAdminUserOrders: () => ({
    data: { pages: [{ orders: fixtures.orders }] },
    isPending: false,
    isFetching: false,
  }),
  useRefundUserOrder: () => ({ mutate: fixtures.mutate, isPending: false }),
}));
vi.mock('@/components/ui/button', () => ({
  Button: ({
    children,
    onClick,
    variant: _variant,
    size: _size,
    ...props
  }: React.ComponentProps<'button'> & { variant?: string; size?: string }) => {
    if (onClick) fixtures.clicks.push(() => onClick({} as never));
    return createElement('button', { ...props, type: 'button' }, children);
  },
}));

import { UserOrderCell } from '@/components/admin/user-order-cells';

beforeEach(() => {
  fixtures.clicks = [];
  vi.clearAllMocks();
  fixtures.orders = [
    {
      paymentId: 'pay-1',
      userId: 'user-1',
      customerName: '用户',
      customerEmail: 'user@example.com',
      createdAt: '2026-11-24T10:00:00Z',
      amount: 990,
      currency: 'USD',
      refundedAmount: 0,
      fullRefundAmount: 990,
      partialRefundAmount: 495,
      grantedCredits: 200,
      purchasedCredits: 200,
      consumedCredits: 100,
      remainingCredits: 100,
      usedOrExpiredCredits: 100,
      reclaimedCredits: 0,
      subscriptionStatus: 'active',
      refundStatus: 'none',
      refundDisabledReason: null,
      error: null,
    },
  ];
});

function renderCell(
  column: React.ComponentProps<typeof UserOrderCell>['column'],
  paymentId = 'pay-1'
) {
  return renderToStaticMarkup(
    createElement(NextIntlClientProvider, {
      locale: 'en',
      messages,
      timeZone: 'UTC',
      // biome-ignore lint/correctness/noChildrenProp: 类型要求显式提供 children。
      children: createElement(UserOrderCell, {
        column,
        userId: 'user-1',
        paymentId,
        onSelectPayment: vi.fn(),
      }),
    })
  );
}

describe('用户表格中的付款和退款', () => {
  it('显示全额与按真实消耗计算的部分退款金额', () => {
    const html = renderCell('refund');
    expect(html).toContain('Full refund · $9.90');
    expect(html).toContain('Partial refund · $4.95');
    fixtures.clicks[1]();
    expect(fixtures.mutate).toHaveBeenCalledWith({
      order: fixtures.orders[0],
      mode: 'remaining',
    });
  });
  it('选择另一笔付款时，退款按钮绑定该订单，不混用上一单积分', () => {
    fixtures.orders.push({
      ...fixtures.orders[0],
      paymentId: 'pay-2',
      amount: 1990,
      fullRefundAmount: 1990,
      partialRefundAmount: 995,
    });
    const html = renderCell('refund', 'pay-2');
    expect(html).toContain('Partial refund · $9.95');
    fixtures.clicks[0]();
    expect(fixtures.mutate).toHaveBeenCalledWith({
      order: fixtures.orders[1],
      mode: 'full',
    });
  });
  it('按选中订单展示金额、购买总积分、真实使用数和可退金额', () => {
    expect(renderCell('payment')).toContain('$9.90');
    expect(renderCell('purchasedCredits')).toContain('200');
    expect(renderCell('consumedCredits')).toContain('100');
    expect(renderCell('refundableAmount')).toContain('$4.95');
    fixtures.orders.push({
      ...fixtures.orders[0],
      paymentId: 'pay-year',
      amount: 12000,
      purchasedCredits: 1200,
      consumedCredits: 10,
      grantedCredits: 100,
      remainingCredits: 90,
      partialRefundAmount: 11900,
    });
    expect(renderCell('payment', 'pay-year')).toContain('$120.00');
    expect(renderCell('purchasedCredits', 'pay-year')).toContain('1200');
    expect(renderCell('consumedCredits', 'pay-year')).toContain('>10<');
    expect(renderCell('refundableAmount', 'pay-year')).toContain('$119.00');
  });
  it('过期积分不显示成已使用，错误订单也不显示虚假的零值', () => {
    Object.assign(fixtures.orders[0], {
      consumedCredits: 10,
      remainingCredits: 0,
      usedOrExpiredCredits: 200,
      partialRefundAmount: 940,
    });
    expect(renderCell('consumedCredits')).toContain('>10<');
    fixtures.orders[0].error = '读取失败';
    expect(renderCell('purchasedCredits')).toContain('—');
    expect(renderCell('consumedCredits')).toContain('—');
    expect(renderCell('refundableAmount')).not.toContain('$0.00');
  });
  it('退款处理中或订单读取失败时禁用退款', () => {
    fixtures.orders[0].refundDisabledReason = 'processing';
    const html = renderCell('refund');
    expect((html.match(/disabled=""/g) ?? []).length).toBe(2);
  });
  it('没有付款时订单指标为空，不提供退款按钮', () => {
    fixtures.orders = [];
    expect(renderCell('payment')).toContain('No paid orders');
    expect(renderCell('purchasedCredits')).toContain('—');
    expect(renderCell('consumedCredits')).toContain('—');
    expect(renderCell('refundableAmount')).toContain('—');
    expect(renderCell('refund')).not.toContain('<button');
  });
});
