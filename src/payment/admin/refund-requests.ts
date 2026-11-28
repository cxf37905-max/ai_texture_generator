import type { CreditDatabaseTransaction } from '@/credits/credits';
import { paymentRefundRequest } from '@/db/schema';
import { and, eq, or } from 'drizzle-orm';
import type { Refund } from 'dodopayments/resources/refunds';
import type { RefundListItem } from 'dodopayments/resources/payments';

export async function findAdminRefundRequest(
  tx: CreditDatabaseTransaction,
  refund: RefundListItem & Partial<Pick<Refund, 'metadata'>>,
  userId: string
) {
  const requestId = refund.metadata?.adminRefundRequestId;
  const [request] = await tx
    .select()
    .from(paymentRefundRequest)
    .where(
      and(
        eq(paymentRefundRequest.paymentId, refund.payment_id),
        eq(paymentRefundRequest.userId, userId),
        or(
          eq(paymentRefundRequest.refundId, refund.refund_id),
          ...(typeof requestId === 'string'
            ? [eq(paymentRefundRequest.id, requestId)]
            : [])
        )
      )
    )
    .limit(1);
  if (
    request &&
    (request.amount !== refund.amount ||
      request.currency !== refund.currency ||
      (request.refundId && request.refundId !== refund.refund_id))
  )
    throw new Error(`后台退款金额或币种与 Dodo 不符：${refund.refund_id}`);
  return request;
}
