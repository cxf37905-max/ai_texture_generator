export interface YearlyCreditPeriod {
  number: number;
  dueAt: Date;
}

function purchaseMonthDate(purchasedAt: Date, months: number): Date {
  const dueAt = new Date(purchasedAt);
  const originalDay = dueAt.getUTCDate();
  dueAt.setUTCDate(1);
  dueAt.setUTCMonth(dueAt.getUTCMonth() + months);
  const monthEnd = new Date(dueAt);
  monthEnd.setUTCMonth(monthEnd.getUTCMonth() + 1);
  monthEnd.setUTCDate(0);
  dueAt.setUTCDate(Math.min(originalDay, monthEnd.getUTCDate()));
  return dueAt;
}

export function getYearlyCreditPeriods(
  purchasedAt: Date
): YearlyCreditPeriod[] {
  if (!Number.isFinite(purchasedAt.getTime()))
    throw new Error(`年付购买时间无效：${purchasedAt}`);
  return Array.from({ length: 12 }, (_, index) => ({
    number: index + 1,
    dueAt: purchaseMonthDate(purchasedAt, index),
  }));
}

export function getCurrentYearlyCreditPeriod(
  purchasedAt: Date,
  now: Date
): YearlyCreditPeriod | undefined {
  if (!Number.isFinite(now.getTime()))
    throw new Error(`年付检查时间无效：${now}`);
  const periods = getYearlyCreditPeriods(purchasedAt);
  if (now >= purchaseMonthDate(purchasedAt, 12)) return undefined;
  return periods.findLast((period) => period.dueAt <= now);
}

export function getYearlyCreditKey(
  userId: string,
  paymentId: string,
  periodNumber: number,
  purchasedAt: Date
): string {
  if (
    !userId ||
    !paymentId ||
    !Number.isInteger(periodNumber) ||
    periodNumber < 1 ||
    periodNumber > 12
  )
    throw new Error(`年付积分期次无效：${userId}/${paymentId}/${periodNumber}`);
  if (!Number.isFinite(purchasedAt.getTime()))
    throw new Error(`年付购买时间无效：${purchasedAt}`);
  return `yearly:SUBSCRIPTION_RENEWAL:${userId}:${paymentId}:${purchasedAt.getTime()}:${periodNumber}`;
}

export function readYearlyCreditPurchaseDate(
  firstPeriodKey: string | null,
  userId: string,
  paymentId: string
): Date {
  const prefix = `yearly:SUBSCRIPTION_RENEWAL:${userId}:${paymentId}:`;
  const suffix = firstPeriodKey?.startsWith(prefix)
    ? firstPeriodKey.slice(prefix.length)
    : '';
  const match = /^(-?\d+):1$/.exec(suffix);
  const purchasedAt = new Date(match ? Number(match[1]) : Number.NaN);
  if (!Number.isFinite(purchasedAt.getTime()))
    throw new Error(
      `年付缺少有效首期购买日期，未发放积分：${userId}/${paymentId}`
    );
  return purchasedAt;
}
