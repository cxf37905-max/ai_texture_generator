import { readRefundCreditDetails } from './refund-credit-details';

interface OrderCreditEntry {
  id: string;
  amount: number;
  remainingAmount: number | null;
  description: string | null;
  paymentId: string | null;
  expirationDate: Date | null;
}

export function summarizeOrderCredits(
  entries: OrderCreditEntry[],
  paymentId: string,
  now = new Date()
) {
  const grants = entries.filter(
    (entry) => entry.paymentId === paymentId && entry.amount > 0
  );
  const refunded = entries
    .filter((entry) => entry.paymentId === paymentId && entry.amount <= 0)
    .reduce((sum, entry) => {
      const details = readRefundCreditDetails(entry.description);
      return (
        sum +
        (details
          ? Object.values(details.reclaimedByGrant).reduce((a, b) => a + b, 0)
          : 0)
      );
    }, 0);
  const reclaimByGrant: Record<string, number> = {};
  let granted = 0;
  let remaining = 0;
  for (const grant of grants) {
    if (
      !Number.isSafeInteger(grant.amount) ||
      !Number.isSafeInteger(grant.remainingAmount) ||
      grant.remainingAmount! < 0 ||
      grant.remainingAmount! > grant.amount
    )
      throw new Error(`订单积分流水无效：${paymentId}/${grant.id}`);
    granted += grant.amount;
    if (grant.expirationDate && grant.expirationDate <= now) continue;
    const available = grant.remainingAmount!;
    remaining += available;
    if (available) reclaimByGrant[grant.id] = available;
  }
  if (remaining + refunded > granted)
    throw new Error(`订单积分总额不一致：${paymentId}`);
  return {
    granted,
    remaining,
    usedOrExpired: granted - remaining - refunded,
    refunded,
    reclaimByGrant,
  };
}

export function proportionalRefundAmount(
  originalAmount: number,
  grantedCredits: number,
  remainingCredits: number,
  refundableAmount: number
) {
  for (const value of [
    originalAmount,
    grantedCredits,
    remainingCredits,
    refundableAmount,
  ]) {
    if (!Number.isSafeInteger(value) || value < 0)
      throw new Error(`退款金额或积分无效：${value}`);
  }
  if (remainingCredits > grantedCredits)
    throw new Error(
      `剩余积分超过发放积分：${remainingCredits}/${grantedCredits}`
    );
  if (!grantedCredits) return 0;
  // 以最小货币单位向下取整，绝不超过当前积分的实际价值或剩余可退金额。
  const amount = Number(
    (BigInt(originalAmount) * BigInt(remainingCredits)) / BigInt(grantedCredits)
  );
  return Math.min(amount, refundableAmount);
}
