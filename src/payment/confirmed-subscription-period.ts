import type { PlanInterval } from './types';

type SubscriptionPeriod = {
  periodStart: Date | null;
  periodEnd: Date | null;
};

type PreviousPaidPeriod = {
  invoiceId?: string | null;
  paid?: boolean;
  periodStart?: Date | null;
  periodEnd?: Date | null;
};

type SuccessfulReceipt = {
  id: string;
  paidAt: Date;
  interval: PlanInterval;
};

function endOfPaidInterval(start: Date, interval: PlanInterval) {
  const end = new Date(start);
  const day = end.getUTCDate();
  end.setUTCDate(1);
  end.setUTCMonth(end.getUTCMonth() + (interval === 'year' ? 12 : 1));
  const lastDay = new Date(end);
  lastDay.setUTCMonth(lastDay.getUTCMonth() + 1, 0);
  end.setUTCDate(Math.min(day, lastDay.getUTCDate()));
  return end;
}

// 只有服务端查证成功的付款才能传入；平台下次扣款日期本身不是付款证明。
export function getConfirmedSubscriptionPeriod(
  previous: PreviousPaidPeriod,
  receipt: SuccessfulReceipt | undefined,
  scheduled: Partial<SubscriptionPeriod>
): SubscriptionPeriod {
  const existing = {
    periodStart: previous.periodStart ?? null,
    periodEnd: previous.periodEnd ?? null,
  };
  if (!receipt) return existing;
  if (
    !receipt.id ||
    !Number.isFinite(receipt.paidAt.getTime()) ||
    !['month', 'year'].includes(receipt.interval)
  )
    throw new Error(
      `订阅成功付款的编号、时间或周期无效：${receipt.id}/${receipt.paidAt}/${receipt.interval}`
    );
  for (const field of ['periodStart', 'periodEnd'] as const) {
    const date = scheduled[field];
    if (date && (!(date instanceof Date) || !Number.isFinite(date.getTime())))
      throw new Error(`订阅账期日期无效：${receipt.id}/${field}/${date}`);
  }
  if (
    previous.paid &&
    previous.invoiceId === receipt.id &&
    existing.periodStart &&
    existing.periodEnd
  )
    return existing;

  const { periodStart, periodEnd } = scheduled;
  // 回调迟到时，平台可能已经排到更后面的账期，不能用旧收据认领它。
  const confirmed =
    periodStart &&
    periodEnd &&
    periodStart <= receipt.paidAt &&
    receipt.paidAt < periodEnd &&
    periodEnd <= endOfPaidInterval(periodStart, receipt.interval)
      ? { periodStart, periodEnd }
      : {
          periodStart: receipt.paidAt,
          periodEnd: endOfPaidInterval(receipt.paidAt, receipt.interval),
        };
  // 旧付款的迟到通知不能倒退已经确认的新账期。
  if (
    previous.paid &&
    existing.periodStart &&
    existing.periodEnd &&
    existing.periodStart > confirmed.periodStart
  )
    return existing;
  return confirmed;
}
