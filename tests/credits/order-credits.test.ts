import { describe, expect, it } from 'vitest';
import {
  proportionalRefundAmount,
  summarizeOrderCredits,
} from '@/credits/order-credits';
import { refundDetailsPrefix } from '@/credits/refund-credit-details';

const now = new Date('2026-11-24T10:00:00Z');
const grant = (overrides = {}) => ({
  id: 'grant-1',
  amount: 200,
  remainingAmount: 100,
  description: null,
  paymentId: 'pay-1',
  expirationDate: new Date('2026-12-24'),
  ...overrides,
});

describe('订单积分及按可用积分退款', () => {
  it('9.9 美元买 200 积分，剩 100 积分时退 4.95 美元', () => {
    const credits = summarizeOrderCredits([grant()], 'pay-1', now);
    expect(credits).toMatchObject({
      granted: 200,
      remaining: 100,
      usedOrExpired: 100,
    });
    expect(
      proportionalRefundAmount(990, credits.granted, credits.remaining, 990)
    ).toBe(495);
  });
  it('只统计当前付款，不使用其他订单或赠送积分', () => {
    const credits = summarizeOrderCredits(
      [
        grant(),
        grant({ id: 'other', paymentId: 'pay-2', remainingAmount: 200 }),
        grant({ id: 'gift', paymentId: null }),
      ],
      'pay-1',
      now
    );
    expect(credits.remaining).toBe(100);
    expect(credits.reclaimByGrant).toEqual({ 'grant-1': 100 });
  });
  it('到期但尚未执行清理的积分也不能计入可用积分', () => {
    const credits = summarizeOrderCredits(
      [grant({ expirationDate: new Date('2026-11-23') })],
      'pay-1',
      now
    );
    expect(credits).toMatchObject({
      remaining: 0,
      usedOrExpired: 200,
      reclaimByGrant: {},
    });
    expect(
      proportionalRefundAmount(990, credits.granted, credits.remaining, 990)
    ).toBe(0);
  });
  it('已退款回收的积分不再算已使用或失效', () => {
    const refund = grant({
      id: 'refund-1',
      amount: -100,
      remainingAmount: null,
      description: `退款${refundDetailsPrefix}${JSON.stringify({
        paymentRecordId: 'record-1',
        originalAmount: 990,
        refundedAmount: 495,
        fullRefund: false,
        reclaimedByGrant: { 'grant-1': 100 },
      })}`,
    });
    expect(
      summarizeOrderCredits(
        [grant({ remainingAmount: 0 }), refund],
        'pay-1',
        now
      )
    ).toMatchObject({
      granted: 200,
      remaining: 0,
      usedOrExpired: 100,
      refunded: 100,
    });
  });
  it('小数金额以最小货币单位向下取整，且不超过剩余可退金额', () => {
    expect(proportionalRefundAmount(990, 200, 37, 990)).toBe(183);
    expect(proportionalRefundAmount(990, 200, 100, 100)).toBe(100);
  });
  it('零积分或不足一个最小货币单位时不发起退款', () => {
    expect(proportionalRefundAmount(990, 0, 0, 990)).toBe(0);
    expect(proportionalRefundAmount(1, 200, 1, 1)).toBe(0);
  });
  it('拒绝负数、非整数、积分超额和损坏的流水', () => {
    expect(() => proportionalRefundAmount(990, 200, 201, 990)).toThrow('超过');
    expect(() => proportionalRefundAmount(990, 200, -1, 990)).toThrow('无效');
    expect(() => proportionalRefundAmount(9.9, 200, 100, 990)).toThrow('无效');
    expect(() =>
      summarizeOrderCredits([grant({ remainingAmount: -1 })], 'pay-1', now)
    ).toThrow('无效');
  });
});
