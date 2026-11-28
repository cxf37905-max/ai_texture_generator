import { describe, expect, it } from 'vitest';
import {
  getCurrentYearlyCreditPeriod,
  getYearlyCreditKey,
  getYearlyCreditPeriods,
  readYearlyCreditPurchaseDate,
} from '@/credits/yearly-credit-periods';

describe('年付购买日分期', () => {
  it('首期编号保存原购买时间，不能读取其他付款或其他期数作为首期', () => {
    const purchasedAt = new Date('2027-01-29T12:00:00Z');
    const key = getYearlyCreditKey('user-1', 'pay-1', 1, purchasedAt);
    expect(readYearlyCreditPurchaseDate(key, 'user-1', 'pay-1')).toEqual(
      purchasedAt
    );
    expect(() => readYearlyCreditPurchaseDate(key, 'user-1', 'pay-2')).toThrow(
      '首期购买日期'
    );
    expect(() =>
      readYearlyCreditPurchaseDate(
        getYearlyCreditKey('user-1', 'pay-1', 2, purchasedAt),
        'user-1',
        'pay-1'
      )
    ).toThrow('首期购买日期');
  });
  it('11月28日购买只安排12期，次年10月28日是最后一期', () => {
    const periods = getYearlyCreditPeriods(new Date('2026-11-28T07:28:00Z'));
    expect(periods).toHaveLength(12);
    expect(periods[0]).toEqual({
      number: 1,
      dueAt: new Date('2026-11-28T07:28:00Z'),
    });
    expect(periods[11]).toEqual({
      number: 12,
      dueAt: new Date('2027-10-28T07:28:00Z'),
    });
  });

  it.each([
    29, 30, 31,
  ])('1月%d日购买，2月临时用月末，3月恢复原购买日', (day) => {
    const periods = getYearlyCreditPeriods(
      new Date(`2027-01-${day}T07:28:00Z`)
    );
    expect(periods[1].dueAt.toISOString()).toBe('2027-02-28T07:28:00.000Z');
    expect(periods[2].dueAt.toISOString()).toBe(`2027-03-${day}T07:28:00.000Z`);
  });

  it('闰年2月29日购买，之后保持29日，下一年2月28日结束', () => {
    const purchasedAt = new Date('2028-02-29T07:28:00Z');
    const periods = getYearlyCreditPeriods(purchasedAt);
    expect(periods[1].dueAt.toISOString()).toBe('2028-03-29T07:28:00.000Z');
    expect(periods[11].dueAt.toISOString()).toBe('2029-01-29T07:28:00.000Z');
    expect(
      getCurrentYearlyCreditPeriod(
        purchasedAt,
        new Date('2029-02-28T07:28:00Z')
      )
    ).toBeUndefined();
  });

  it('2月有29日时，1月31日购买临时用29日', () => {
    expect(
      getYearlyCreditPeriods(new Date('2028-01-31T07:28:00Z'))[1].dueAt
    ).toEqual(new Date('2028-02-29T07:28:00Z'));
  });

  it('购买前和整年结束后都没有可发期数，未到时间不提前进入下一期', () => {
    const purchasedAt = new Date('2026-11-28T07:28:00Z');
    expect(
      getCurrentYearlyCreditPeriod(
        purchasedAt,
        new Date('2026-11-28T07:27:59Z')
      )
    ).toBeUndefined();
    expect(
      getCurrentYearlyCreditPeriod(
        purchasedAt,
        new Date('2026-12-28T07:27:59Z')
      )?.number
    ).toBe(1);
    expect(
      getCurrentYearlyCreditPeriod(
        purchasedAt,
        new Date('2026-12-28T07:28:00Z')
      )?.number
    ).toBe(2);
    expect(
      getCurrentYearlyCreditPeriod(
        purchasedAt,
        new Date('2027-11-28T07:28:00Z')
      )
    ).toBeUndefined();
  });

  it('不使用服务器本地时区计算日期', () => {
    const periods = getYearlyCreditPeriods(
      new Date('2027-01-29T23:30:00+08:00')
    );
    expect(periods[1].dueAt.toISOString()).toBe('2027-02-28T15:30:00.000Z');
    expect(periods[2].dueAt.toISOString()).toBe('2027-03-29T15:30:00.000Z');
  });

  it('防重按用户、成功付款和期数区分，第13期直接报错', () => {
    expect(
      getYearlyCreditKey('user-1', 'pay-1', 2, new Date('2026-01-29T12:00:00Z'))
    ).not.toBe(
      getYearlyCreditKey('user-1', 'pay-2', 2, new Date('2026-01-29T12:00:00Z'))
    );
    expect(
      getYearlyCreditKey('user-1', 'pay-1', 2, new Date('2026-01-29T12:00:00Z'))
    ).not.toBe(
      getYearlyCreditKey('user-1', 'pay-1', 3, new Date('2026-01-29T12:00:00Z'))
    );
    expect(() =>
      getYearlyCreditKey(
        'user-1',
        'pay-1',
        13,
        new Date('2026-01-29T12:00:00Z')
      )
    ).toThrow('期次无效');
  });
});
