import { describe, expect, it } from 'vitest';
import {
  proportionalRefundAmount,
  summarizeOrderCredits,
  consumedCreditRefundAmount,
  subscriptionPurchasedCredits,
} from '@/credits/order-credits';
import { refundDetailsPrefix } from '@/credits/refund-credit-details';

const now = new Date('2026-11-24T10:00:00Z');
const grant = (overrides = {}) => ({
  id: 'grant-1',
  amount: 200,
  remainingAmount: 100,
  consumedAmount: 100,
  description: null,
  paymentId: 'pay-1',
  expirationDate: new Date('2026-12-24'),
  ...overrides,
});

describe('订单积分及一次性订单原有退款公式', () => {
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

describe('月付、年付按真实消耗计算部分退款', () => {
  it('9.9 美元买 100 积分，用 10、过期 20，退 8.91 美元', () => {
    const entries = [
      grant({ amount: 80, consumedAmount: 10, remainingAmount: 70 }),
      grant({
        id: 'expired',
        amount: 20,
        consumedAmount: 0,
        remainingAmount: 20,
        expirationDate: new Date('2026-11-23'),
      }),
    ];
    const beforeCleanup = summarizeOrderCredits(entries, 'pay-1', now);
    entries[1].remainingAmount = 0;
    const afterCleanup = summarizeOrderCredits(entries, 'pay-1', now);
    for (const credits of [beforeCleanup, afterCleanup]) {
      expect(credits).toMatchObject({
        consumed: 10,
        remaining: 70,
        granted: 100,
      });
      expect(
        consumedCreditRefundAmount(990, 100, credits.consumed, 0, 990)
      ).toBe(891);
    }
    expect(subscriptionPurchasedCredits(entries, 'pay-1', false, 999)).toBe(
      100
    );
  });

  it('年付 120 美元买 1200 积分，首期只发100、用了10，退119美元', () => {
    const entries = [
      grant({
        amount: 100,
        consumedAmount: 10,
        remainingAmount: 90,
        idempotencyKey: 'yearly:SUBSCRIPTION_RENEWAL:user:pay-1:123:1',
      }),
    ];
    const purchased = subscriptionPurchasedCredits(entries, 'pay-1', true, 999);
    expect(purchased).toBe(1200);
    expect(consumedCreditRefundAmount(12000, purchased, 10, 0, 12000)).toBe(
      11900
    );
  });

  it('年付发到后面月份后仍使用首期额度，当前配置修改不改变单价', () => {
    const entries = [
      grant({
        id: 'later',
        amount: 100,
        consumedAmount: 30,
        remainingAmount: 70,
        idempotencyKey: 'yearly:SUBSCRIPTION_RENEWAL:user:pay-1:123:6',
      }),
      grant({
        amount: 100,
        consumedAmount: 20,
        remainingAmount: 0,
        idempotencyKey: 'yearly:SUBSCRIPTION_RENEWAL:user:pay-1:123:1',
      }),
    ];
    expect(subscriptionPurchasedCredits(entries, 'pay-1', true, 500)).toBe(
      1200
    );
    const credits = summarizeOrderCredits(entries, 'pay-1', now);
    expect(
      consumedCreditRefundAmount(12000, 1200, credits.consumed, 0, 12000)
    ).toBe(11500);
  });

  it('未使用的积分全部过期，仍可退回整笔实付款', () => {
    const credits = summarizeOrderCredits(
      [
        grant({
          consumedAmount: 0,
          remainingAmount: 0,
          expirationDate: new Date('2026-11-23'),
        }),
      ],
      'pay-1',
      now
    );
    expect(credits.consumed).toBe(0);
    expect(consumedCreditRefundAmount(990, 200, credits.consumed, 0, 990)).toBe(
      990
    );
  });

  it('未发首期时从对应套餐读取总额度，实际消耗为零', () => {
    expect(subscriptionPurchasedCredits([], 'pay-new', false, 100)).toBe(100);
    expect(subscriptionPurchasedCredits([], 'pay-new', true, 100)).toBe(1200);
    expect(consumedCreditRefundAmount(990, 100, 0, 0, 990)).toBe(990);
  });

  it('其他订单与赠送积分的消耗不计入本单', () => {
    const credits = summarizeOrderCredits(
      [
        grant({ amount: 100, consumedAmount: 10, remainingAmount: 90 }),
        grant({
          id: 'other',
          paymentId: 'pay-other',
          amount: 100,
          consumedAmount: 90,
          remainingAmount: 10,
        }),
        grant({
          id: 'gift',
          paymentId: null,
          amount: 100,
          consumedAmount: 70,
          remainingAmount: 30,
        }),
      ],
      'pay-1',
      now
    );
    expect(credits.consumed).toBe(10);
    expect(subscriptionPurchasedCredits([grant()], 'pay-1', false, 900)).toBe(
      200
    );
  });

  it('已退款金额先扣除，不能通过再次部分退款退回已消费价值', () => {
    expect(consumedCreditRefundAmount(990, 100, 10, 891, 99)).toBe(0);
    expect(consumedCreditRefundAmount(990, 100, 10, 400, 590)).toBe(491);
    expect(consumedCreditRefundAmount(990, 100, 10, 0, 500)).toBe(500);
  });

  it('已全部消耗时退零，小数按最小货币单位向下取整', () => {
    expect(consumedCreditRefundAmount(990, 200, 200, 0, 990)).toBe(0);
    expect(consumedCreditRefundAmount(990, 200, 163, 0, 990)).toBe(183);
    expect(consumedCreditRefundAmount(1, 200, 1, 0, 1)).toBe(0);
  });

  it('拒绝缺失或损坏的消耗计数、购买额度和金额', () => {
    expect(() =>
      summarizeOrderCredits(
        [grant({ consumedAmount: undefined })],
        'pay-1',
        now
      )
    ).toThrow('流水无效');
    expect(() =>
      summarizeOrderCredits([grant({ consumedAmount: 201 })], 'pay-1', now)
    ).toThrow('流水无效');
    expect(() => consumedCreditRefundAmount(990, 100, 101, 0, 990)).toThrow(
      '超过'
    );
    expect(() => consumedCreditRefundAmount(990, 0, 0, 0, 990)).toThrow('为零');
    expect(() => consumedCreditRefundAmount(990, 100, -1, 0, 990)).toThrow(
      '无效'
    );
    expect(() => subscriptionPurchasedCredits([], 'pay-1', true, 0)).toThrow(
      '额度无效'
    );
  });
});
