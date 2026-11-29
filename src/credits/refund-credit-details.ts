export interface RefundCreditDetails {
  paymentRecordId: string;
  originalAmount: number;
  refundedAmount: number;
  fullRefund: boolean;
  endsSubscription?: boolean;
  reclaimedByGrant: Record<string, number>;
  reclaimByGrant?: Record<string, number>;
}

export const refundDetailsPrefix = '\n退款记账：';

export function readRefundCreditDetails(description: string | null) {
  if (!description) return null;
  const index = description.indexOf(refundDetailsPrefix);
  if (index < 0) return null;
  const details = JSON.parse(
    description.slice(index + refundDetailsPrefix.length)
  ) as RefundCreditDetails;
  if (
    !details.paymentRecordId ||
    !Number.isSafeInteger(details.originalAmount) ||
    details.originalAmount <= 0 ||
    !Number.isSafeInteger(details.refundedAmount) ||
    details.refundedAmount <= 0 ||
    details.refundedAmount > details.originalAmount ||
    typeof details.fullRefund !== 'boolean' ||
    (details.endsSubscription !== undefined &&
      typeof details.endsSubscription !== 'boolean') ||
    !details.reclaimedByGrant ||
    Object.values(details.reclaimedByGrant).some(
      (amount) => !Number.isSafeInteger(amount) || amount < 0
    ) ||
    (details.reclaimByGrant &&
      Object.values(details.reclaimByGrant).some(
        (amount) => !Number.isSafeInteger(amount) || amount < 0
      ))
  )
    throw new Error('数据库退款记账信息无效');
  return details;
}
