import 'server-only';

import { findPaymentPriceKey } from '@/config/website';
import type { CreditDatabaseTransaction } from '@/credits/credits';
import {
  summarizeOrderCredits,
  proportionalRefundAmount,
  consumedCreditRefundAmount,
  subscriptionPurchasedCredits,
} from '@/credits/order-credits';
import { findConfiguredPriceById, findPlanByPriceId } from '@/lib/price-plan';
import { PlanIntervals } from '@/payment/types';
import { getDb } from '@/db';
import {
  creditTransaction,
  payment,
  paymentRefundRequest,
  user,
} from '@/db/schema';
import { and, eq, or } from 'drizzle-orm';
import DodoPayments from 'dodopayments';
import { z } from 'zod';
import type { AdminOrder, AdminOrdersPage } from './order-types';

type OrderDatabase =
  | Awaited<ReturnType<typeof getDb>>
  | CreditDatabaseTransaction;

export function createAdminDodoClient() {
  const bearerToken = process.env.DODO_PAYMENTS_API_KEY;
  if (!bearerToken) throw new Error('缺少 DODO_PAYMENTS_API_KEY');
  return new DodoPayments({
    bearerToken,
    environment: process.env.DODO_DEBUG === 'true' ? 'test_mode' : 'live_mode',
    timeout: 10000,
    maxRetries: 0,
  });
}

export async function readDodoOrder(
  client: DodoPayments,
  paymentId: string,
  db: OrderDatabase
) {
  const receipt = await client.payments.retrieve(paymentId);
  if (receipt.payment_id !== paymentId || receipt.status !== 'succeeded')
    throw new Error(`付款未成功或编号不符：${paymentId}/${receipt.status}`);
  const ownerId = z.string().min(1).parse(receipt.metadata.userId);
  const syncId = z.string().min(1).parse(receipt.metadata.paymentSyncId);
  const [record] = await db
    .select()
    .from(payment)
    .where(
      and(
        eq(payment.userId, ownerId),
        eq(payment.customerId, receipt.customer.customer_id),
        or(
          eq(payment.paymentSyncId, syncId),
          eq(payment.invoiceId, paymentId),
          ...(receipt.subscription_id
            ? [eq(payment.subscriptionId, receipt.subscription_id)]
            : [])
        )
      )
    )
    .limit(1);
  if (
    !record ||
    findPaymentPriceKey(record.priceId)?.provider !== 'dodo' ||
    (record.subscriptionId &&
      record.subscriptionId !== receipt.subscription_id) ||
    (record.paymentSyncId && record.paymentSyncId !== syncId)
  )
    throw new Error(`付款未匹配站内 Dodo 订单：${paymentId}`);
  const [entries, lineItems, requests] = await Promise.all([
    db
      .select()
      .from(creditTransaction)
      .where(
        and(
          eq(creditTransaction.userId, ownerId),
          eq(creditTransaction.paymentId, paymentId)
        )
      ),
    client.payments.retrieveLineItems(paymentId, {
      query: { currency: receipt.currency },
    }),
    db
      .select()
      .from(paymentRefundRequest)
      .where(eq(paymentRefundRequest.paymentId, paymentId)),
  ]);
  if (
    lineItems.currency !== receipt.currency ||
    !lineItems.items.length ||
    !Number.isSafeInteger(receipt.total_amount) ||
    receipt.total_amount <= 0
  )
    throw new Error(
      `付款金额或退款币种无效：${paymentId}/${lineItems.currency}`
    );
  for (const item of lineItems.items) {
    if (
      ![item.amount, item.tax, item.refundable_amount].every(
        (amount) => Number.isSafeInteger(amount) && amount >= 0
      )
    )
      throw new Error(`Dodo 可退款金额无效：${paymentId}/${item.items_id}`);
  }
  for (const request of requests) {
    if (
      !['submitting', 'pending', 'review', 'unknown'].includes(request.status)
    )
      continue;
    for (const candidate of receipt.refunds) {
      if (request.refundId && request.refundId !== candidate.refund_id)
        continue;
      if (
        !request.refundId &&
        new Date(candidate.created_at) < request.createdAt
      )
        continue;
      const refund = await client.refunds.retrieve(candidate.refund_id);
      if (
        request.refundId !== refund.refund_id &&
        refund.metadata.adminRefundRequestId !== request.id
      )
        continue;
      if (
        refund.payment_id !== paymentId ||
        refund.amount !== request.amount ||
        refund.currency !== request.currency
      )
        throw new Error(`后台退款与 Dodo 记录不一致：${request.id}`);
      const settled = entries.some(
        (entry) => entry.idempotencyKey === `refund:dodo:${refund.refund_id}`
      );
      const status =
        refund.status === 'succeeded'
          ? settled
            ? 'succeeded'
            : 'pending'
          : refund.status;
      await db
        .update(paymentRefundRequest)
        .set({ refundId: refund.refund_id, status, updatedAt: new Date() })
        .where(eq(paymentRefundRequest.id, request.id));
      request.refundId = refund.refund_id;
      request.status = status;
      break;
    }
  }
  const refundedAmount = receipt.refunds
    .filter((refund) => refund.status === 'succeeded')
    .reduce((sum, refund) => {
      if (
        refund.currency !== receipt.currency ||
        !Number.isSafeInteger(refund.amount) ||
        refund.amount! <= 0
      )
        throw new Error(`退款金额或币种无效：${refund.refund_id}`);
      return sum + refund.amount!;
    }, 0);
  // 已完成但尚未入账的退款也要等待，不能让旧积分余额发起第二次退款。
  const unsettledRefund = receipt.refunds.some(
    (refund) =>
      refund.status === 'succeeded' &&
      !entries.some(
        (entry) => entry.idempotencyKey === `refund:dodo:${refund.refund_id}`
      )
  );
  const activeRequests = requests.filter((request) =>
    ['submitting', 'pending', 'review', 'unknown'].includes(request.status)
  );
  const pendingRefund =
    receipt.refunds.some((refund) =>
      ['pending', 'review'].includes(refund.status)
    ) ||
    activeRequests.length > 0 ||
    unsettledRefund;
  const refundableAmount = Math.max(
    0,
    Math.min(
      receipt.total_amount - refundedAmount,
      lineItems.items.reduce((sum, item) => sum + item.refundable_amount, 0)
    )
  );
  const credits = summarizeOrderCredits(entries, paymentId);
  const purchasedProductId = lineItems.items.find((item) =>
    findConfiguredPriceById(item.items_id)
  )?.items_id;
  const originalPriceId = z
    .string()
    .min(1)
    .parse(purchasedProductId ?? receipt.metadata.priceId ?? record.priceId);
  const originalPrice = findConfiguredPriceById(originalPriceId);
  const purchasedCredits =
    record.type === 'subscription'
      ? subscriptionPurchasedCredits(
          entries,
          paymentId,
          (originalPrice?.interval ?? record.interval) === PlanIntervals.YEAR,
          findPlanByPriceId(originalPriceId)?.credits?.amount ?? 0
        )
      : credits.granted;
  const partialRefundAmount =
    record.type === 'subscription'
      ? consumedCreditRefundAmount(
          receipt.total_amount,
          purchasedCredits,
          credits.consumed,
          refundedAmount,
          refundableAmount
        )
      : proportionalRefundAmount(
          receipt.total_amount,
          credits.granted,
          credits.remaining,
          refundableAmount
        );
  return {
    receipt,
    record,
    lineItems,
    requests,
    credits,
    partialRefundAmount,
    purchasedCredits,
    refundedAmount,
    refundableAmount,
    pendingRefund,
  };
}

export async function listAdminOrders(input: {
  pageIndex: number;
  userId?: string;
}): Promise<AdminOrdersPage> {
  const db = await getDb();
  let customerIds: string[] = [];
  let customerName: string | null = null;
  if (input.userId) {
    const [owner] = await db
      .select()
      .from(user)
      .where(eq(user.id, input.userId))
      .limit(1);
    if (!owner) throw new Error(`找不到用户：${input.userId}`);
    customerName = owner.name;
    const records = await db
      .select()
      .from(payment)
      .where(eq(payment.userId, owner.id));
    customerIds = [
      ...new Set(
        records
          .filter(
            (record) => findPaymentPriceKey(record.priceId)?.provider === 'dodo'
          )
          .map((record) => record.customerId)
      ),
    ];
    if (!customerIds.length)
      return {
        orders: [],
        pageIndex: input.pageIndex,
        hasMore: false,
        customerName,
        testMode: process.env.DODO_DEBUG === 'true',
      };
  }
  const client = createAdminDodoClient();
  const pages = await Promise.all(
    (customerIds.length ? customerIds : [undefined]).map((customerId) =>
      client.payments.list({
        page_number: input.pageIndex,
        page_size: 10,
        status: 'succeeded',
        ...(customerId ? { customer_id: customerId } : {}),
      })
    )
  );
  const items = pages
    .flatMap((page) => page.items)
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  const orders = await Promise.all(
    items.map(async (item): Promise<AdminOrder> => {
      const base = {
        paymentId: item.payment_id,
        userId: null,
        customerName: item.customer.name ?? item.customer.email,
        customerEmail: item.customer.email,
        createdAt: item.created_at,
        currency: item.currency,
        amount: item.total_amount,
        refundedAmount: 0,
        fullRefundAmount: 0,
        partialRefundAmount: 0,
        grantedCredits: 0,
        purchasedCredits: 0,
        consumedCredits: 0,
        remainingCredits: 0,
        usedOrExpiredCredits: 0,
        reclaimedCredits: 0,
        subscriptionStatus: null,
        refundStatus: 'none' as const,
        refundDisabledReason: null,
        error: null,
      };
      try {
        const order = await readDodoOrder(client, item.payment_id, db);
        if (input.userId && order.record.userId !== input.userId)
          throw new Error(`付款与筛选用户不符：${item.payment_id}`);
        const { credits } = order;
        return {
          ...base,
          amount: order.receipt.total_amount,
          currency: order.receipt.currency,
          userId: order.record.userId,
          refundedAmount: order.refundedAmount,
          fullRefundAmount: order.refundableAmount,
          partialRefundAmount: order.partialRefundAmount,
          grantedCredits: credits.granted,
          purchasedCredits: order.purchasedCredits,
          consumedCredits: credits.consumed,
          remainingCredits: credits.remaining,
          usedOrExpiredCredits: credits.usedOrExpired,
          reclaimedCredits: credits.refunded,
          subscriptionStatus:
            order.record.type === 'subscription' ? order.record.status : null,
          refundStatus: order.pendingRefund
            ? 'processing'
            : order.refundableAmount === 0
              ? 'full'
              : order.refundedAmount > 0
                ? 'partial'
                : 'none',
          refundDisabledReason: order.pendingRefund
            ? 'processing'
            : order.refundableAmount === 0
              ? 'refunded'
              : null,
        };
      } catch (error) {
        // 某笔订单异常时明确展示原因，其余订单仍可查看。
        return {
          ...base,
          error: error instanceof Error ? error.message : '订单读取失败',
          refundDisabledReason: 'unavailable',
        };
      }
    })
  );
  return {
    orders,
    pageIndex: input.pageIndex,
    hasMore: pages.some((page) => page.items.length === 10),
    customerName,
    testMode: process.env.DODO_DEBUG === 'true',
  };
}
