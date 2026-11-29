import { describe, expect, it } from 'vitest';
import { PlanIntervals } from '@/payment/types';
import { getConfirmedSubscriptionPeriod } from '@/payment/confirmed-subscription-period';

const previous = {
  invoiceId: 'paid-april',
  paid: true,
  periodStart: new Date('2026-04-01T12:00:00Z'),
  periodEnd: new Date('2026-05-01T12:00:00Z'),
};
const scheduled = {
  periodStart: new Date('2026-05-01T12:00:00Z'),
  periodEnd: new Date('2026-06-01T12:00:00Z'),
};

describe('已付款订阅账期', () => {
  it('只有新排期、没有成功付款时，保留原已付款账期', () => {
    expect(
      getConfirmedSubscriptionPeriod(previous, undefined, scheduled)
    ).toEqual({
      periodStart: previous.periodStart,
      periodEnd: previous.periodEnd,
    });
    expect(getConfirmedSubscriptionPeriod({}, undefined, scheduled)).toEqual({
      periodStart: null,
      periodEnd: null,
    });
  });

  it.each([
    PlanIntervals.MONTH,
    PlanIntervals.YEAR,
  ] as const)('旧%s付款重复通知不能延长原账期', (interval) => {
    const record = {
      ...previous,
      periodEnd: new Date(
        interval === PlanIntervals.YEAR
          ? '2027-04-01T12:00:00Z'
          : '2026-05-01T12:00:00Z'
      ),
    };
    const result = getConfirmedSubscriptionPeriod(
      record,
      {
        id: previous.invoiceId,
        paidAt: previous.periodStart,
        interval,
      },
      {
        periodStart: new Date('2027-04-01T12:00:00Z'),
        periodEnd: new Date('2028-04-01T12:00:00Z'),
      }
    );
    expect(result.periodEnd).toEqual(record.periodEnd);
    expect(result.periodStart).toEqual(record.periodStart);
  });

  it.each([
    PlanIntervals.MONTH,
    PlanIntervals.YEAR,
  ] as const)('新的%s付款确认后采用对应账期，重试不再推进', (interval) => {
    const next = {
      periodStart: scheduled.periodStart,
      periodEnd: new Date(
        interval === PlanIntervals.YEAR
          ? '2027-05-01T12:00:00Z'
          : '2026-06-01T12:00:00Z'
      ),
    };
    const receipt = { id: 'paid-may', paidAt: next.periodStart, interval };
    const result = getConfirmedSubscriptionPeriod(previous, receipt, next);
    expect(result).toEqual(next);
    expect(
      getConfirmedSubscriptionPeriod(
        { ...previous, invoiceId: receipt.id, ...result },
        receipt,
        { ...next, periodEnd: new Date('2029-01-01Z') }
      )
    ).toEqual(next);
  });

  it('上期成功付款首次迟到时，也不能认领平台已经推进的新一期', () => {
    expect(
      getConfirmedSubscriptionPeriod(
        {},
        {
          id: 'paid-april',
          paidAt: previous.periodStart,
          interval: PlanIntervals.MONTH,
        },
        scheduled
      )
    ).toEqual({
      periodStart: previous.periodStart,
      periodEnd: previous.periodEnd,
    });
  });

  it('只修改下次扣款日期、没有推进开始日期，也不能把一笔月付变成多个月', () => {
    expect(
      getConfirmedSubscriptionPeriod(
        {},
        {
          id: 'paid-april',
          paidAt: previous.periodStart,
          interval: PlanIntervals.MONTH,
        },
        {
          periodStart: previous.periodStart,
          periodEnd: new Date('2027-05-01Z'),
        }
      ).periodEnd
    ).toEqual(previous.periodEnd);
  });

  it('旧付款迟到不能覆盖已经确认的新账期', () => {
    expect(
      getConfirmedSubscriptionPeriod(
        { invoiceId: 'paid-may', paid: true, ...scheduled },
        {
          id: 'paid-april',
          paidAt: previous.periodStart,
          interval: PlanIntervals.MONTH,
        },
        previous
      )
    ).toEqual(scheduled);
  });

  it('失败付款的预存日期不能阻止后来真实成功的付款确认账期', () => {
    expect(
      getConfirmedSubscriptionPeriod(
        { ...previous, paid: false },
        {
          id: previous.invoiceId,
          paidAt: scheduled.periodStart,
          interval: PlanIntervals.MONTH,
        },
        scheduled
      )
    ).toEqual(scheduled);
  });

  it.each([
    ['2027-01-31T08:09:10Z', PlanIntervals.MONTH, '2027-02-28T08:09:10.000Z'],
    ['2028-01-31T08:09:10Z', PlanIntervals.MONTH, '2028-02-29T08:09:10.000Z'],
    ['2028-02-29T08:09:10Z', PlanIntervals.YEAR, '2029-02-28T08:09:10.000Z'],
  ] as const)('缺少对应账期时，%s 的%s付款只确认一个周期', (paidAt, interval, end) => {
    const result = getConfirmedSubscriptionPeriod(
      {},
      { id: 'receipt', paidAt: new Date(paidAt), interval },
      {}
    );
    expect(result.periodStart?.toISOString()).toBe(
      new Date(paidAt).toISOString()
    );
    expect(result.periodEnd?.toISOString()).toBe(end);
  });

  it('两个不同订阅各自确认，不共用结束日期或付款编号', () => {
    const monthly = getConfirmedSubscriptionPeriod(
      previous,
      {
        id: PlanIntervals.MONTH,
        paidAt: scheduled.periodStart,
        interval: PlanIntervals.MONTH,
      },
      scheduled
    );
    const yearly = getConfirmedSubscriptionPeriod(
      {},
      {
        id: PlanIntervals.YEAR,
        paidAt: previous.periodStart,
        interval: PlanIntervals.YEAR,
      },
      {}
    );
    expect(monthly.periodEnd).toEqual(scheduled.periodEnd);
    expect(yearly.periodEnd).toEqual(new Date('2027-04-01T12:00:00Z'));
    expect(previous.periodEnd).toEqual(new Date('2026-05-01T12:00:00Z'));
  });

  it('付款日期或平台日期损坏时明确报错', () => {
    expect(() =>
      getConfirmedSubscriptionPeriod(
        {},
        { id: 'bad', paidAt: new Date('bad'), interval: PlanIntervals.MONTH },
        {}
      )
    ).toThrow('订阅成功付款');
    expect(() =>
      getConfirmedSubscriptionPeriod(
        {},
        {
          id: 'receipt',
          paidAt: previous.periodStart,
          interval: PlanIntervals.MONTH,
        },
        { periodEnd: new Date('bad') }
      )
    ).toThrow('订阅账期日期无效');
  });
});
