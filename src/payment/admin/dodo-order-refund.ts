import 'server-only';

import { randomUUID } from 'node:crypto';
import type { CreditDatabaseTransaction } from '@/credits/credits';
import { proportionalRefundAmount } from '@/credits/order-credits';
import { getDb } from '@/db';
import { paymentRefundRequest } from '@/db/schema';
import { eq, sql } from 'drizzle-orm';
import DodoPayments from 'dodopayments';
import { createAdminDodoClient, readDodoOrder } from './dodo-order-query';
import type { AdminRefundMode } from './order-types';

async function lockRefundOrder(
  tx: CreditDatabaseTransaction,
  order: {
    userId: string;
    subscriptionId: string | null;
    paymentId: string;
  }
) {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${`payment:dodo:${order.subscriptionId || order.paymentId}`}, 0))`
  );
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${order.userId}, 0))`
  );
}

function refundAmount(
  order: Awaited<ReturnType<typeof readDodoOrder>>,
  mode: AdminRefundMode
) {
  return mode === 'full'
    ? order.refundableAmount
    : proportionalRefundAmount(
        order.receipt.total_amount,
        order.credits.granted,
        order.credits.remaining,
        order.refundableAmount
      );
}

export async function refundAdminOrder(input: {
  paymentId: string;
  mode: AdminRefundMode;
  expectedAmount: number;
  expectedRemainingCredits: number;
  adminUserId: string;
}) {
  const db = await getDb();
  const client = createAdminDodoClient();
  const initial = await readDodoOrder(client, input.paymentId, db);
  const lock = {
    userId: initial.record.userId,
    subscriptionId: initial.record.subscriptionId,
    paymentId: input.paymentId,
  };
  // 先保存退款请求。即使网络中断，也保留记录，避免再次点击重复退款。
  const request = await db.transaction(async (tx) => {
    await lockRefundOrder(tx, lock);
    const order = await readDodoOrder(client, input.paymentId, tx);
    if (order.pendingRefund)
      throw new Error(`这笔订单已有退款正在处理：${input.paymentId}`);
    const amount = refundAmount(order, input.mode);
    if (amount <= 0)
      throw new Error(`这笔订单没有可退金额：${input.paymentId}`);
    if (
      amount !== input.expectedAmount ||
      order.credits.remaining !== input.expectedRemainingCredits
    )
      throw new Error('订单积分或退款金额已变化，请刷新后按新金额退款');
    const [created] = await tx
      .insert(paymentRefundRequest)
      .values({
        id: randomUUID(),
        userId: lock.userId,
        adminUserId: input.adminUserId,
        paymentId: input.paymentId,
        mode: input.mode,
        amount,
        currency: order.receipt.currency,
        reclaimByGrant: order.credits.reclaimByGrant,
        status: 'submitting',
      })
      .returning();
    return created;
  });
  try {
    return await db.transaction(async (tx) => {
      await lockRefundOrder(tx, lock);
      const order = await readDodoOrder(client, input.paymentId, tx);
      if (
        refundAmount(order, input.mode) !== request.amount ||
        Object.keys(order.credits.reclaimByGrant).length !==
          Object.keys(request.reclaimByGrant).length ||
        Object.entries(request.reclaimByGrant).some(
          ([id, amount]) => order.credits.reclaimByGrant[id] !== amount
        )
      ) {
        await tx
          .update(paymentRefundRequest)
          .set({ status: 'failed', updatedAt: new Date() })
          .where(eq(paymentRefundRequest.id, request.id));
        return { status: 'changed' as const, refundId: null };
      }
      const items = [];
      let remaining = request.amount;
      for (const item of order.lineItems.items) {
        const amount = Math.min(remaining, item.refundable_amount);
        if (amount)
          items.push({ item_id: item.items_id, amount, tax_inclusive: true });
        remaining -= amount;
      }
      if (remaining)
        throw new Error(`可退商品金额不足：${input.paymentId}/${remaining}`);
      // 新版 API 支持指定原付款币种，本地 SDK 会原样发送这些字段。
      const body = {
        payment_id: input.paymentId,
        currency: request.currency,
        items,
        reason:
          input.mode === 'full'
            ? '管理员发起全额退款'
            : '按当前可用积分价值退款',
        metadata: {
          adminRefundRequestId: request.id,
          adminUserId: input.adminUserId,
        },
      };
      const refund = await client.refunds.create(body, { maxRetries: 0 });
      if (
        refund.payment_id !== input.paymentId ||
        refund.amount !== request.amount ||
        refund.currency !== request.currency ||
        !refund.refund_id
      )
        throw new Error(`Dodo 返回的退款金额或订单不符：${input.paymentId}`);
      await tx
        .update(paymentRefundRequest)
        .set({
          refundId: refund.refund_id,
          status: refund.status === 'succeeded' ? 'pending' : refund.status,
          updatedAt: new Date(),
        })
        .where(eq(paymentRefundRequest.id, request.id));
      // 即使 API 已返回成功，也等待真实回调完成积分和权益记账。
      return { status: refund.status, refundId: refund.refund_id };
    });
  } catch (error) {
    const rejected =
      error instanceof DodoPayments.APIError &&
      error.status !== undefined &&
      error.status >= 400 &&
      error.status < 500 &&
      ![408, 409, 429].includes(error.status);
    await db
      .update(paymentRefundRequest)
      .set({ status: rejected ? 'failed' : 'unknown', updatedAt: new Date() })
      .where(eq(paymentRefundRequest.id, request.id));
    if (rejected) throw new Error(`Dodo 拒绝退款：${error.message}`);
    throw new Error(
      '退款请求结果暂未确认，已保留记录并暂停重复退款，请刷新核对'
    );
  }
}
