import { beforeEach, describe, expect, it, vi } from 'vitest';

const fixtures = vi.hoisted(() => {
  const requests: Array<Record<string, any>> = [];
  const create = vi.fn();
  const read = vi.fn();
  class ApiError extends Error {
    constructor(public status: number) {
      super('平台拒绝');
    }
  }
  const db = {
    execute: vi.fn(),
    transaction: async (callback: (tx: any) => Promise<any>) => {
      const snapshot = structuredClone(requests);
      try {
        return await callback(db);
      } catch (error) {
        requests.splice(0, requests.length, ...snapshot);
        throw error;
      }
    },
    insert: () => ({
      values: (row: Record<string, any>) => ({
        returning: async () => {
          requests.push(row);
          return [row];
        },
      }),
    }),
    update: () => ({
      set: (patch: Record<string, any>) => ({
        where: async () => {
          Object.assign(requests[0], patch);
        },
      }),
    }),
  };
  return { requests, create, read, db, ApiError };
});

vi.mock('server-only', () => ({}));
vi.mock('@/db', () => ({ getDb: async () => fixtures.db }));
vi.mock('@/payment/admin/dodo-order-query', () => ({
  createAdminDodoClient: () => ({ refunds: { create: fixtures.create } }),
  readDodoOrder: fixtures.read,
}));
vi.mock('dodopayments', () => ({ default: { APIError: fixtures.ApiError } }));

import { refundAdminOrder } from '@/payment/admin/dodo-order-refund';
import { consumedCreditRefundAmount } from '@/credits/order-credits';

const input = () => ({
  paymentId: 'pay-1',
  mode: 'remaining' as const,
  expectedAmount: 495,
  expectedRemainingCredits: 100,
  adminUserId: 'admin-1',
});
const order = () => ({
  record: { userId: 'user-1', subscriptionId: 'sub-1' },
  receipt: { total_amount: 990, currency: 'USD' },
  credits: {
    granted: 200,
    consumed: 100,
    remaining: 100,
    reclaimByGrant: { 'grant-1': 100 },
  },
  partialRefundAmount: consumedCreditRefundAmount(990, 200, 100, 0, 990),
  refundableAmount: 990,
  lineItems: { items: [{ items_id: 'product-1', refundable_amount: 990 }] },
  pendingRefund: fixtures.requests.some(
    (request) => request.status !== 'failed'
  ),
});

beforeEach(() => {
  vi.clearAllMocks();
  fixtures.requests.length = 0;
  fixtures.read.mockImplementation(async () => order());
  fixtures.create.mockImplementation(async (body) => ({
    payment_id: body.payment_id,
    amount: body.items[0].amount,
    currency: 'USD',
    refund_id: 'ref-1',
    status: 'succeeded',
  }));
});

describe('管理员一键退款提交', () => {
  it('自动提交 4.95 美元并保存待回收积分，等待回调记账', async () => {
    expect(await refundAdminOrder(input())).toMatchObject({
      refundId: 'ref-1',
      status: 'succeeded',
    });
    expect(fixtures.create).toHaveBeenCalledWith(
      expect.objectContaining({
        payment_id: 'pay-1',
        currency: 'USD',
        items: [{ item_id: 'product-1', amount: 495, tax_inclusive: true }],
      }),
      { maxRetries: 0 }
    );
    expect(fixtures.requests[0]).toMatchObject({
      adminUserId: 'admin-1',
      amount: 495,
      reclaimByGrant: { 'grant-1': 100 },
      status: 'pending',
    });
  });
  it('全额退款使用当前剩余可退金额，不使用原价硬编码', async () => {
    fixtures.read.mockImplementation(async () => ({
      ...order(),
      refundableAmount: 600,
    }));
    await refundAdminOrder({ ...input(), mode: 'full', expectedAmount: 600 });
    expect(fixtures.create.mock.calls[0][0].items[0].amount).toBe(600);
  });
  it('已经有退款处理中时拒绝重复点击', async () => {
    await refundAdminOrder(input());
    await expect(refundAdminOrder(input())).rejects.toThrow('正在处理');
    expect(fixtures.create).toHaveBeenCalledTimes(1);
  });
  it('拒绝客户端伪造金额、使用旧积分数或已无可退金额', async () => {
    await expect(
      refundAdminOrder({ ...input(), expectedAmount: 999 })
    ).rejects.toThrow('已变化');
    await expect(
      refundAdminOrder({ ...input(), expectedRemainingCredits: 200 })
    ).rejects.toThrow('已变化');
    fixtures.read.mockImplementation(async () => ({
      ...order(),
      credits: { ...order().credits, consumed: 200, remaining: 0 },
      partialRefundAmount: 0,
    }));
    await expect(refundAdminOrder(input())).rejects.toThrow('没有可退金额');
    expect(fixtures.create).not.toHaveBeenCalled();
  });
  it('预留后积分发生变化，不调用退款 API，并释放预留', async () => {
    fixtures.read.mockImplementation(async () =>
      fixtures.requests.length
        ? {
            ...order(),
            partialRefundAmount: 490,
            credits: {
              ...order().credits,
              consumed: 101,
              remaining: 99,
              reclaimByGrant: { 'grant-1': 99 },
            },
          }
        : order()
    );
    expect(await refundAdminOrder(input())).toMatchObject({
      status: 'changed',
    });
    expect(fixtures.requests[0].status).toBe('failed');
    expect(fixtures.create).not.toHaveBeenCalled();
  });
  it('平台明确拒绝时释放预留，网络结果不明时保留记录防止多退', async () => {
    fixtures.create.mockRejectedValueOnce(new fixtures.ApiError(400));
    await expect(refundAdminOrder(input())).rejects.toThrow('拒绝退款');
    expect(fixtures.requests[0].status).toBe('failed');
    fixtures.requests.length = 0;
    fixtures.create.mockRejectedValueOnce(new Error('网络中断'));
    await expect(refundAdminOrder(input())).rejects.toThrow('结果暂未确认');
    expect(fixtures.requests[0].status).toBe('unknown');
    await expect(refundAdminOrder(input())).rejects.toThrow('正在处理');
    expect(fixtures.create).toHaveBeenCalledTimes(2);
  });

  it('全部过期但从未消耗时，部分退款仍可退整笔，预留为空也能防重复', async () => {
    fixtures.read.mockImplementation(async () => ({
      ...order(),
      partialRefundAmount: 990,
      credits: { granted: 200, consumed: 0, remaining: 0, reclaimByGrant: {} },
    }));
    await refundAdminOrder({
      ...input(),
      expectedAmount: 990,
      expectedRemainingCredits: 0,
    });
    expect(fixtures.create.mock.calls[0][0].items[0].amount).toBe(990);
    expect(fixtures.requests[0].reclaimByGrant).toEqual({});
    await expect(
      refundAdminOrder({
        ...input(),
        expectedAmount: 990,
        expectedRemainingCredits: 0,
      })
    ).rejects.toThrow('正在处理');
  });
});
