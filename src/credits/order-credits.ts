import { readRefundCreditDetails } from './refund-credit-details';

interface OrderCreditEntry {
  id: string;
  amount: number;
  remainingAmount: number | null;
  consumedAmount: number;
  idempotencyKey?: string | null;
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
  let consumed = 0;
  for (const grant of grants) {
    if (
      !Number.isSafeInteger(grant.amount) ||
      !Number.isSafeInteger(grant.remainingAmount) ||
      grant.remainingAmount! < 0 ||
      grant.remainingAmount! > grant.amount ||
      !Number.isSafeInteger(grant.consumedAmount) ||
      grant.consumedAmount < 0 ||
      grant.consumedAmount + grant.remainingAmount! > grant.amount
    )
      throw new Error(`订单积分流水无效：${paymentId}/${grant.id}`);
    granted += grant.amount;
    consumed += grant.consumedAmount;
    if (grant.expirationDate && grant.expirationDate <= now) continue;
    const available = grant.remainingAmount!;
    remaining += available;
    if (available) reclaimByGrant[grant.id] = available;
  }
  if (consumed + remaining + refunded > granted)
    throw new Error(`订单积分总额不一致：${paymentId}`);
  return {
    granted,
    remaining,
    consumed,
    usedOrExpired: granted - remaining - refunded,
    refunded,
    reclaimByGrant,
  };
}

// 首期原始额度不随后续发放、消耗、过期或套餐配置调整而变化。
export function subscriptionPurchasedCredits(
  entries: OrderCreditEntry[],
  paymentId: string,
  yearly: boolean,
  configuredPeriodCredits: number
) {
  const grants = entries.filter(
    (entry) => entry.paymentId === paymentId && entry.amount > 0
  );
  const firstYearly = grants.find(
    (entry) =>
      entry.idempotencyKey?.startsWith('yearly:SUBSCRIPTION_RENEWAL:') &&
      entry.idempotencyKey.endsWith(':1')
  );
  const purchased =
    firstYearly || yearly
      ? (firstYearly?.amount ?? grants[0]?.amount ?? configuredPeriodCredits) *
        12
      : grants.length
        ? grants.reduce((sum, grant) => sum + grant.amount, 0)
        : configuredPeriodCredits;
  if (!Number.isSafeInteger(purchased) || purchased <= 0)
    throw new Error(`订单购买积分额度无效：${paymentId}/${purchased}`);
  return purchased;
}

export function consumedCreditRefundAmount(
  originalAmount: number,
  purchasedCredits: number,
  consumedCredits: number,
  refundedAmount: number,
  refundableAmount: number
) {
  for (const value of [
    originalAmount,
    purchasedCredits,
    consumedCredits,
    refundedAmount,
    refundableAmount,
  ]) {
    if (!Number.isSafeInteger(value) || value < 0)
      throw new Error(`退款金额或积分无效：${value}`);
  }
  if (!purchasedCredits || consumedCredits > purchasedCredits)
    throw new Error(
      `真实消耗超过购买积分或购买额度为零：${consumedCredits}/${purchasedCredits}`
    );
  // 按整笔付款计算可退总额，再扣已退金额，避免多次部分退款合计超过应退金额。
  const eligible = Number(
    (BigInt(originalAmount) * BigInt(purchasedCredits - consumedCredits)) /
      BigInt(purchasedCredits)
  );
  return Math.min(Math.max(0, eligible - refundedAmount), refundableAmount);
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
