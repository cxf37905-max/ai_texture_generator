import { beforeEach, describe, expect, it, vi } from 'vitest';

const fixtures = vi.hoisted(() => ({
  session: null as null | { user: { id: string; role: string } },
  list: vi.fn(),
  refund: vi.fn(),
}));
vi.mock('@/lib/server', () => ({ getSession: async () => fixtures.session }));
vi.mock('@/payment/admin/dodo-order-query', () => ({
  listAdminOrders: fixtures.list,
}));
vi.mock('@/payment/admin/dodo-order-refund', () => ({
  refundAdminOrder: fixtures.refund,
}));

import { getAdminOrdersAction } from '@/actions/get-admin-orders';
import { refundAdminOrderAction } from '@/actions/refund-admin-order';

beforeEach(() => {
  vi.clearAllMocks();
  fixtures.session = null;
  fixtures.list.mockResolvedValue({ orders: [], pageIndex: 0 });
  fixtures.refund.mockResolvedValue({ status: 'pending', refundId: 'ref-1' });
});

describe('后台订单和退款权限', () => {
  it('未登录时不能查询订单或发起退款', async () => {
    await getAdminOrdersAction({ pageIndex: 0 });
    await refundAdminOrderAction({
      paymentId: 'pay-1',
      mode: 'full',
      expectedAmount: 990,
      expectedRemainingCredits: 200,
    });
    expect(fixtures.list).not.toHaveBeenCalled();
    expect(fixtures.refund).not.toHaveBeenCalled();
  });
  it('普通用户不能绕过页面直接调用退款或订单接口', async () => {
    fixtures.session = { user: { id: 'user-1', role: 'user' } };
    await getAdminOrdersAction({ pageIndex: 0 });
    await refundAdminOrderAction({
      paymentId: 'pay-1',
      mode: 'remaining',
      expectedAmount: 495,
      expectedRemainingCredits: 100,
    });
    expect(fixtures.list).not.toHaveBeenCalled();
    expect(fixtures.refund).not.toHaveBeenCalled();
  });
  it('退款操作人只从服务器登录信息读取，不接受客户端伪造', async () => {
    fixtures.session = { user: { id: 'real-admin', role: 'admin' } };
    const request = {
      paymentId: 'pay-1',
      mode: 'remaining' as const,
      expectedAmount: 495,
      expectedRemainingCredits: 100,
      adminUserId: 'forged-admin',
    };
    const result = await refundAdminOrderAction(request);
    expect(result?.data?.success).toBe(true);
    expect(fixtures.refund).toHaveBeenCalledWith({
      ...request,
      adminUserId: 'real-admin',
    });
  });
  it('管理员查询分页，非法金额和分页不进入业务代码', async () => {
    fixtures.session = { user: { id: 'admin-1', role: 'admin' } };
    await getAdminOrdersAction({ pageIndex: 2 });
    expect(fixtures.list).toHaveBeenCalledWith({ pageIndex: 2 });
    fixtures.list.mockClear();
    await getAdminOrdersAction({ pageIndex: -1 });
    await refundAdminOrderAction({
      paymentId: 'pay-1',
      mode: 'remaining',
      expectedAmount: -1,
      expectedRemainingCredits: 100,
    });
    expect(fixtures.list).not.toHaveBeenCalled();
    expect(fixtures.refund).not.toHaveBeenCalled();
  });
});
