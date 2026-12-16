import { randomUUID } from 'node:crypto';
import { and, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from '@/db';
import {
  creditTransaction,
  paymentRefundRequest,
  userCredit,
} from '@/db/schema';
import { lockUserCredits, type CreditDatabaseTransaction } from './credit-lock';
import { applyRecordedPaymentRefund } from './credits';
import { CREDIT_TRANSACTION_TYPE } from './types';

const consumedGrantsSchema = z.record(
  z.string().min(1),
  z.number().int().positive().safe()
);

/**
 * 撤销一笔已记录的扣分，不新增可花费的赠送积分。
 * 确认生成失败后，可在更新任务状态的同一事务中调用 refundFailedGeneration。
 * consumptionKey 必须与 consumeCredits 的 idempotencyKey 一致。
 */
export async function reverseCreditConsumption({
  userId,
  consumptionKey,
  description = '生成失败，撤销原积分消耗',
  transaction,
}: {
  userId: string;
  consumptionKey: string;
  description?: string;
  transaction?: CreditDatabaseTransaction;
}) {
  if (!userId || !consumptionKey || !description)
    throw new Error(`撤销扣分参数不完整：${userId}/${consumptionKey}`);
  const reverse = async (tx: CreditDatabaseTransaction) => {
    await lockUserCredits(tx, userId);
    const [usage] = await tx
      .select()
      .from(creditTransaction)
      .where(
        and(
          eq(creditTransaction.userId, userId),
          eq(creditTransaction.idempotencyKey, consumptionKey),
          eq(creditTransaction.type, CREDIT_TRANSACTION_TYPE.USAGE)
        )
      )
      .limit(1);
    if (!usage)
      throw new Error(`找不到原扣分记录：${userId}/${consumptionKey}`);
    const reversalKey = `consumption-reversal:${usage.id}`;
    const [previous] = await tx
      .select({ id: creditTransaction.id })
      .from(creditTransaction)
      .where(eq(creditTransaction.idempotencyKey, reversalKey))
      .limit(1);
    if (previous) return false;

    const parsed = consumedGrantsSchema.safeParse(usage.consumedGrants);
    if (!parsed.success)
      throw new Error(`原扣分缺少有效的批次明细：${usage.id}`);
    const deductions = Object.entries(parsed.data);
    const amount = deductions.reduce((sum, [, credits]) => sum + credits, 0);
    if (
      !Number.isSafeInteger(amount) ||
      amount <= 0 ||
      amount !== -usage.amount
    )
      throw new Error(
        `原扣分明细与金额不符：${usage.id}/${amount}/${usage.amount}`
      );
    const grants = await tx
      .select()
      .from(creditTransaction)
      .where(
        and(
          eq(creditTransaction.userId, userId),
          inArray(
            creditTransaction.id,
            deductions.map(([id]) => id)
          )
        )
      );
    const paymentIds = [
      ...new Set(
        grants.flatMap((grant) => (grant.paymentId ? [grant.paymentId] : []))
      ),
    ];
    if (paymentIds.length) {
      const [pending] = await tx
        .select({ id: paymentRefundRequest.id })
        .from(paymentRefundRequest)
        .where(
          and(
            eq(paymentRefundRequest.userId, userId),
            inArray(paymentRefundRequest.paymentId, paymentIds),
            inArray(paymentRefundRequest.status, [
              'submitting',
              'pending',
              'review',
              'unknown',
            ])
          )
        )
        .limit(1);
      if (pending)
        throw new Error(
          `原订单正在退款，稍后重试撤销扣分：${usage.id}/${pending.id}`
        );
    }

    const balances = await tx
      .select()
      .from(userCredit)
      .where(eq(userCredit.userId, userId))
      .limit(2);
    const balance = balances[0];
    if (!balance || balances.length !== 1)
      throw new Error(`撤销扣分时余额记录不唯一：${userId}`);
    const now = new Date();
    let expired = 0;
    for (const [id, credits] of deductions) {
      const grant = grants.find((entry) => entry.id === id);
      if (
        !grant ||
        grant.amount <= 0 ||
        !Number.isSafeInteger(grant.consumedAmount) ||
        grant.consumedAmount < credits ||
        !Number.isSafeInteger(grant.remainingAmount) ||
        grant.remainingAmount! < 0 ||
        grant.consumedAmount + grant.remainingAmount! > grant.amount
      )
        throw new Error(`原积分批次无法撤销扣分：${usage.id}/${id}/${credits}`);
      const isExpired = Boolean(
        grant.expirationDate && grant.expirationDate <= now
      );
      if (isExpired) expired += credits;
      await tx
        .update(creditTransaction)
        .set({
          consumedAmount: grant.consumedAmount - credits,
          remainingAmount: grant.remainingAmount! + (isExpired ? 0 : credits),
          updatedAt: now,
        })
        .where(eq(creditTransaction.id, id));
    }
    await tx
      .update(userCredit)
      .set({
        currentCredits: balance.currentCredits + amount - expired,
        updatedAt: now,
      })
      .where(eq(userCredit.id, balance.id));
    // 仅记撤销流水，余额已归还原批次；此流水不能被再次消费或算作订单新发放。
    await tx.insert(creditTransaction).values({
      id: randomUUID(),
      userId,
      type: CREDIT_TRANSACTION_TYPE.REFUND,
      amount,
      remainingAmount: 0,
      consumedAmount: 0,
      idempotencyKey: reversalKey,
      description,
      createdAt: now,
      updatedAt: now,
    });
    if (expired)
      await tx.insert(creditTransaction).values({
        id: randomUUID(),
        userId,
        type: CREDIT_TRANSACTION_TYPE.EXPIRE,
        amount: -expired,
        remainingAmount: null,
        idempotencyKey: `${reversalKey}:expired`,
        description: '撤销消耗的积分已超过原有效期，不恢复可用余额',
        createdAt: now,
        updatedAt: now,
      });
    // 若现金退款已先完成，沿用原退款规则立即回收恢复的积分，避免权益复活。
    for (const paymentId of paymentIds)
      await applyRecordedPaymentRefund(tx, userId, paymentId);
    return true;
  };
  if (transaction) return reverse(transaction);
  const db = await getDb();
  return db.transaction(reverse);
}

// 通用生成失败入口：各项目在确认任务失败后使用原扣分编号调用。
export { reverseCreditConsumption as refundFailedGeneration };
