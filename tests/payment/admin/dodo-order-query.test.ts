// biome-ignore-all lint/suspicious/noThenProperty: 模拟可以 await 的数据库查询。
import { beforeEach, describe, expect, it, vi } from 'vitest';

const fixtures = vi.hoisted(() => {
  const tables = Object.fromEntries(
    ['payment', 'creditTransaction', 'paymentRefundRequest', 'user'].map(
      (name) => [
        name,
        {
          name,
          userId: 'userId',
          paymentId: 'paymentId',
          customerId: 'customerId',
        },
      ]
    )
  );
  const rows: Record<string, any[]> = {
    payment: [],
    creditTransaction: [],
    paymentRefundRequest: [],
    user: [],
  };
  const list = vi.fn();
  const retrieve = vi.fn();
  const lineItems = vi.fn();
  const db = {
    select: () => {
      let table: { name: string };
      const query: any = {
        from: (value: { name: string }) => {
          table = value;
          return query;
        },
        where: () => query,
        limit: () => query,
        then: (resolve: (value: any) => void) =>
          Promise.resolve(rows[table.name]).then(resolve),
      };
      return query;
    },
  };
  return {
    tables,
    rows,
    list,
    retrieve,
    lineItems,
    db,
    interval: 'month',
    periodCredits: 200,
  };
});
vi.mock('server-only', () => ({}));
vi.mock('@/db', () => ({ getDb: async () => fixtures.db }));
vi.mock('@/db/schema', () => fixtures.tables);
vi.mock('@/config/website', () => ({
  findPaymentPriceKey: () => ({ provider: 'dodo' }),
}));
vi.mock('@/lib/price-plan', () => ({
  findConfiguredPriceById: (id: string) => ({
    interval: id === 'original-month' ? 'month' : fixtures.interval,
  }),
  findPlanByPriceId: () => ({ credits: { amount: fixtures.periodCredits } }),
}));
vi.mock('dodopayments', () => ({
  default: class {
    payments = {
      list: fixtures.list,
      retrieve: fixtures.retrieve,
      retrieveLineItems: fixtures.lineItems,
    };
  },
}));

import {
  createAdminDodoClient,
  listAdminOrders,
  readDodoOrder,
} from '@/payment/admin/dodo-order-query';

beforeEach(() => {
  vi.clearAllMocks();
  fixtures.interval = 'month';
  fixtures.periodCredits = 200;
  vi.stubEnv('DODO_PAYMENTS_API_KEY', '仅用于测试');
  vi.stubEnv('DODO_DEBUG', 'true');
  for (const name of Object.keys(fixtures.rows)) fixtures.rows[name] = [];
  fixtures.rows.payment.push({
    userId: 'user-1',
    customerId: 'customer-1',
    priceId: 'product-1',
    paymentSyncId: 'sync-1',
    subscriptionId: 'sub-1',
    type: 'subscription',
    status: 'active',
  });
  fixtures.rows.creditTransaction.push({
    id: 'grant-1',
    paymentId: 'pay-1',
    amount: 200,
    remainingAmount: 100,
    consumedAmount: 100,
    expirationDate: null,
    description: null,
  });
  const receipt = {
    payment_id: 'pay-1',
    status: 'succeeded',
    business_id: 'business-1',
    customer: {
      customer_id: 'customer-1',
      name: '测试用户',
      email: 'example@example.com',
    },
    metadata: { userId: 'user-1', paymentSyncId: 'sync-1' },
    subscription_id: 'sub-1',
    created_at: '2026-11-24T10:00:00Z',
    currency: 'USD',
    total_amount: 990,
    refunds: [],
  };
  fixtures.list.mockResolvedValue({ items: [receipt] });
  fixtures.retrieve.mockResolvedValue(receipt);
  fixtures.lineItems.mockResolvedValue({
    currency: 'USD',
    items: [
      { items_id: 'product-1', amount: 990, tax: 0, refundable_amount: 990 },
    ],
  });
});

describe('Dodo 后台订单读取', () => {
  it('订阅换套餐后仍按原付款商品的月付周期计算，避免使用旧元信息或当前套餐', async () => {
    fixtures.interval = 'year';
    fixtures.periodCredits = 999;
    Object.assign(fixtures.rows.creditTransaction[0], {
      amount: 100,
      consumedAmount: 10,
      remainingAmount: 90,
    });
    const receipt = await fixtures.retrieve();
    receipt.metadata.priceId = 'stale-year';
    fixtures.lineItems.mockResolvedValue({
      currency: 'USD',
      items: [
        {
          items_id: 'original-month',
          amount: 990,
          tax: 0,
          refundable_amount: 990,
        },
      ],
    });
    const page = await listAdminOrders({ pageIndex: 0 });
    expect(page.orders[0]).toMatchObject({
      purchasedCredits: 100,
      consumedCredits: 10,
      partialRefundAmount: 891,
      error: null,
    });
  });
  it('同一用户有多个付款客户记录时，都查询，避免漏掉较早的付款', async () => {
    fixtures.rows.user.push({ id: 'user-1', name: '用户' });
    fixtures.rows.payment.push({
      ...fixtures.rows.payment[0],
      customerId: 'customer-2',
    });
    fixtures.list.mockResolvedValue({ items: [] });
    await listAdminOrders({ pageIndex: 0, userId: 'user-1' });
    expect(fixtures.list).toHaveBeenCalledWith(
      expect.objectContaining({ customer_id: 'customer-1' })
    );
    expect(fixtures.list).toHaveBeenCalledWith(
      expect.objectContaining({ customer_id: 'customer-2' })
    );
  });
  it('没有付款的用户不需要配置 Dodo 密钥也能显示空订单', async () => {
    vi.stubEnv('DODO_PAYMENTS_API_KEY', '');
    fixtures.rows.user.push({ id: 'user-1', name: '用户' });
    fixtures.rows.payment = [];
    const result = await listAdminOrders({ pageIndex: 0, userId: 'user-1' });
    expect(result.orders).toEqual([]);
    expect(fixtures.list).not.toHaveBeenCalled();
  });
  it('Dodo 第一页使用编号 0，展示每单积分和自动计算金额', async () => {
    const page = await listAdminOrders({ pageIndex: 0 });
    expect(fixtures.list).toHaveBeenCalledWith({
      page_number: 0,
      page_size: 10,
      status: 'succeeded',
    });
    expect(page.orders[0]).toMatchObject({
      amount: 990,
      remainingCredits: 100,
      usedOrExpiredCredits: 100,
      partialRefundAmount: 495,
      purchasedCredits: 200,
      consumedCredits: 100,
      fullRefundAmount: 990,
      error: null,
    });
    expect(fixtures.lineItems).toHaveBeenCalledWith('pay-1', {
      query: { currency: 'USD' },
    });
  });
  it('未入账的成功退款暂停新退款，避免按旧余额多退', async () => {
    const receipt = await fixtures.retrieve();
    receipt.refunds = [
      { refund_id: 'ref-1', status: 'succeeded', currency: 'USD', amount: 100 },
    ];
    const page = await listAdminOrders({ pageIndex: 0 });
    expect(page.orders[0]).toMatchObject({
      refundStatus: 'processing',
      refundDisabledReason: 'processing',
    });
  });
  it('某一订单异常会显示错误并禁用退款，不显示虚假的可用积分', async () => {
    fixtures.lineItems.mockResolvedValue({ currency: 'EUR', items: [] });
    const page = await listAdminOrders({ pageIndex: 0 });
    expect(page.orders[0].error).toContain('退款币种无效');
    expect(page.orders[0].refundDisabledReason).toBe('unavailable');
  });
  it('拒绝未付款、错误付款编号或不属于本站的订单', async () => {
    const receipt = await fixtures.retrieve();
    receipt.status = 'processing';
    await expect(
      readDodoOrder(createAdminDodoClient(), 'pay-1', fixtures.db as never)
    ).rejects.toThrow('付款未成功');
    receipt.status = 'succeeded';
    fixtures.rows.payment = [];
    await expect(
      readDodoOrder(createAdminDodoClient(), 'pay-1', fixtures.db as never)
    ).rejects.toThrow('未匹配');
  });

  it('过期清理后的零余额不会被当成真实消耗，后台仍显示全额可退', async () => {
    Object.assign(fixtures.rows.creditTransaction[0], {
      consumedAmount: 0,
      remainingAmount: 0,
      expirationDate: new Date('2020-01-01'),
    });
    const page = await listAdminOrders({ pageIndex: 0 });
    expect(page.orders[0]).toMatchObject({
      remainingCredits: 0,
      partialRefundAmount: 990,
      error: null,
    });
  });

  it('年付显示和服务端复核使用同一金额，未发的11期不视为消耗', async () => {
    fixtures.interval = 'year';
    fixtures.periodCredits = 999;
    Object.assign(fixtures.rows.creditTransaction[0], {
      amount: 100,
      consumedAmount: 10,
      remainingAmount: 90,
      idempotencyKey: 'yearly:SUBSCRIPTION_RENEWAL:user-1:pay-1:123:1',
    });
    const receipt = await fixtures.retrieve();
    receipt.total_amount = 12000;
    fixtures.lineItems.mockResolvedValue({
      currency: 'USD',
      items: [
        {
          items_id: 'product-1',
          amount: 12000,
          tax: 0,
          refundable_amount: 12000,
        },
      ],
    });
    const order = await readDodoOrder(
      createAdminDodoClient(),
      'pay-1',
      fixtures.db as never
    );
    const page = await listAdminOrders({ pageIndex: 0 });
    expect(order.partialRefundAmount).toBe(11900);
    expect(page.orders[0].partialRefundAmount).toBe(order.partialRefundAmount);
    expect(page.orders[0]).toMatchObject({
      purchasedCredits: 1200,
      grantedCredits: 100,
      consumedCredits: 10,
    });
  });
});
