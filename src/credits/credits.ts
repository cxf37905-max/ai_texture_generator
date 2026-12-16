import { randomUUID } from 'crypto';
import { websiteConfig } from '@/config/website';
import { getDb } from '@/db';
import {
  creditTransaction,
  payment,
  paymentRefundRequest,
  userCredit,
} from '@/db/schema';
import type { Payment } from '@/db/types';
import {
  findConfiguredPriceById,
  findPlanByPlanId,
  findPlanByPriceId,
} from '@/lib/price-plan';
import { PlanIntervals } from '@/payment/types';
import { addDays } from 'date-fns';
import {
  and,
  asc,
  eq,
  gt,
  inArray,
  isNull,
  lt,
  not,
  or,
  sql,
} from 'drizzle-orm';
import { CREDIT_TRANSACTION_TYPE } from './types';
import {
  getYearlyCreditKey,
  getYearlyCreditPeriods,
} from './yearly-credit-periods';
import {
  type RefundCreditDetails,
  readRefundCreditDetails as refundCreditDetails,
  refundDetailsPrefix,
} from './refund-credit-details';

import { lockUserCredits, type CreditDatabaseTransaction } from './credit-lock';
export type { CreditDatabaseTransaction } from './credit-lock';

function getMonthlyCreditKey(type: string, userId: string, date = new Date()) {
  const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  return `monthly:${type}:${userId}:${month}`;
}

// 付款、退款和消耗共用用户事务锁；退款只回收原付款对应的未使用积分。
export async function applyRecordedPaymentRefund(
  tx: CreditDatabaseTransaction,
  userId: string,
  paymentId: string
) {
  const refunds = await tx
    .select()
    .from(creditTransaction)
    .where(
      and(
        eq(creditTransaction.userId, userId),
        eq(creditTransaction.paymentId, paymentId),
        eq(creditTransaction.type, CREDIT_TRANSACTION_TYPE.REFUND)
      )
    );
  const grants = await tx
    .select()
    .from(creditTransaction)
    .where(
      and(
        eq(creditTransaction.userId, userId),
        eq(creditTransaction.paymentId, paymentId),
        gt(creditTransaction.amount, 0)
      )
    );
  for (const refund of refunds) {
    const details = refundCreditDetails(refund.description);
    if (!details) continue;
    let reclaimed = 0;
    for (const grant of grants) {
      if (
        details.endsSubscription &&
        !details.fullRefund &&
        grant.expirationDate &&
        grant.expirationDate <= new Date()
      )
        continue;
      const remaining = grant.remainingAmount ?? 0;
      const previous = details.reclaimedByGrant[grant.id] ?? 0;
      const target = Math.floor(
        (grant.amount * details.refundedAmount) / details.originalAmount
      );
      const deduction = Math.min(
        remaining,
        details.fullRefund || details.endsSubscription
          ? remaining
          : Math.max(
              0,
              (details.reclaimByGrant
                ? (details.reclaimByGrant[grant.id] ?? 0)
                : target) - previous
            )
      );
      if (!deduction) continue;
      await tx
        .update(creditTransaction)
        .set({ remainingAmount: remaining - deduction, updatedAt: new Date() })
        .where(eq(creditTransaction.id, grant.id));
      grant.remainingAmount = remaining - deduction;
      details.reclaimedByGrant[grant.id] = previous + deduction;
      reclaimed += deduction;
    }
    if (!reclaimed) continue;
    const balances = await tx
      .select()
      .from(userCredit)
      .where(eq(userCredit.userId, userId))
      .limit(2);
    if (balances.length !== 1 || balances[0].currentCredits < reclaimed) {
      throw new Error(`退款积分余额与流水不一致：${userId}/${paymentId}`);
    }
    await tx
      .update(userCredit)
      .set({
        currentCredits: balances[0].currentCredits - reclaimed,
        updatedAt: new Date(),
      })
      .where(eq(userCredit.id, balances[0].id));
    await tx
      .update(creditTransaction)
      .set({
        amount: refund.amount - reclaimed,
        description:
          (refund.description ?? '').split(refundDetailsPrefix)[0] +
          refundDetailsPrefix +
          JSON.stringify(details),
        updatedAt: new Date(),
      })
      .where(eq(creditTransaction.id, refund.id));
  }
}

export async function isPaymentFullyRefunded(
  userId: string,
  paymentId: string,
  transaction?: CreditDatabaseTransaction
) {
  const db = transaction ?? (await getDb());
  const refunds = await db
    .select()
    .from(creditTransaction)
    .where(
      and(
        eq(creditTransaction.userId, userId),
        eq(creditTransaction.paymentId, paymentId),
        eq(creditTransaction.type, CREDIT_TRANSACTION_TYPE.REFUND)
      )
    );
  return refunds.some(
    (refund) => refundCreditDetails(refund.description)?.fullRefund
  );
}

export async function isSubscriptionPaymentRefunded(
  userId: string,
  paymentId: string,
  transaction?: CreditDatabaseTransaction
) {
  const db = transaction ?? (await getDb());
  const [refund] = await db
    .select({ id: creditTransaction.id })
    .from(creditTransaction)
    .where(
      and(
        eq(creditTransaction.userId, userId),
        eq(creditTransaction.paymentId, paymentId),
        eq(creditTransaction.type, CREDIT_TRANSACTION_TYPE.REFUND)
      )
    )
    .limit(1);
  return Boolean(refund);
}

// 支付商只提供已验签、已向平台确认的退款事实，共用数据库和积分规则。
export async function settlePaymentRefund(input: {
  provider: string;
  refundId: string;
  record: Payment;
  paymentId: string;
  originalAmount: number;
  refundedAmount: number;
  fullRefund?: boolean;
  latestPaymentId?: string;
  legacyPaymentIds?: string[];
  transaction?: CreditDatabaseTransaction;
  processedAt?: Date;
  reclaimByGrant?: Record<string, number>;
}) {
  const { record, paymentId, originalAmount, refundedAmount } = input;
  if (
    !input.refundId ||
    !paymentId ||
    !Number.isSafeInteger(originalAmount) ||
    !Number.isSafeInteger(refundedAmount) ||
    originalAmount <= 0 ||
    refundedAmount <= 0 ||
    refundedAmount > originalAmount
  ) {
    throw new Error(
      `退款金额或付款标识无效：${input.provider}/${input.refundId}/${refundedAmount}/${originalAmount}`
    );
  }
  const settle = async (tx: CreditDatabaseTransaction) => {
    await lockUserCredits(tx, record.userId);
    const [current] = await tx
      .select()
      .from(payment)
      .where(eq(payment.id, record.id))
      .limit(1);
    if (!current || current.userId !== record.userId)
      throw new Error(`退款付款记录不存在：${record.id}`);
    const key = `refund:${input.provider}:${input.refundId}`;
    const refunds = await tx
      .select()
      .from(creditTransaction)
      .where(
        and(
          eq(creditTransaction.userId, record.userId),
          eq(creditTransaction.paymentId, paymentId),
          eq(creditTransaction.type, CREDIT_TRANSACTION_TYPE.REFUND)
        )
      );
    const duplicate = refunds.find((refund) => refund.idempotencyKey === key);
    const total = refunds.reduce(
      (sum, refund) =>
        sum + (refundCreditDetails(refund.description)?.refundedAmount ?? 0),
      duplicate ? 0 : refundedAmount
    );
    const fullRefund =
      input.fullRefund ||
      total >= originalAmount ||
      refunds.some(
        (refund) => refundCreditDetails(refund.description)?.fullRefund
      );
    if (input.legacyPaymentIds?.length) {
      await tx
        .update(creditTransaction)
        .set({ paymentId })
        .where(
          and(
            eq(creditTransaction.userId, record.userId),
            inArray(creditTransaction.paymentId, input.legacyPaymentIds),
            gt(creditTransaction.amount, 0)
          )
        );
    }
    if (!duplicate) {
      const details: RefundCreditDetails = {
        paymentRecordId: record.id,
        originalAmount,
        refundedAmount,
        fullRefund: Boolean(fullRefund),
        ...(record.type === 'subscription' ? { endsSubscription: true } : {}),
        reclaimedByGrant: {},
        ...(input.reclaimByGrant
          ? { reclaimByGrant: input.reclaimByGrant }
          : {}),
      };
      await tx.insert(creditTransaction).values({
        id: randomUUID(),
        userId: record.userId,
        type: CREDIT_TRANSACTION_TYPE.REFUND,
        amount: 0,
        paymentId,
        idempotencyKey: key,
        description:
          `${input.provider} 退款，按原付款回收未使用积分` +
          refundDetailsPrefix +
          JSON.stringify(details),
      });
    }
    if (duplicate && (input.reclaimByGrant || record.type === 'subscription')) {
      const details = refundCreditDetails(duplicate.description);
      if (!details) throw new Error(`退款积分记账缺失：${input.refundId}`);
      if (input.reclaimByGrant) details.reclaimByGrant = input.reclaimByGrant;
      if (record.type === 'subscription') details.endsSubscription = true;
      await tx
        .update(creditTransaction)
        .set({
          description:
            (duplicate.description ?? '').split(refundDetailsPrefix)[0] +
            refundDetailsPrefix +
            JSON.stringify(details),
        })
        .where(eq(creditTransaction.id, duplicate.id));
    }
    await applyRecordedPaymentRefund(tx, record.userId, paymentId);
    const affectsAccess =
      (fullRefund || current.type === 'subscription') &&
      (current.type === 'one_time' ||
        ((input.latestPaymentId ?? current.invoiceId) === paymentId &&
          (current.invoiceId === record.invoiceId ||
            current.invoiceId === paymentId)));
    if (affectsAccess)
      await tx
        .update(payment)
        .set({
          paid: false,
          status: 'canceled',
          ...(current.type === 'subscription' && !current.invoiceId
            ? { invoiceId: paymentId }
            : {}),
          cancelAtPeriodEnd: false,
          webhookProcessedAt: input.processedAt ?? new Date(),
          updatedAt: new Date(),
        })
        .where(eq(payment.id, current.id));
  };
  if (input.transaction) return settle(input.transaction);
  const db = await getDb();
  return db.transaction(settle);
}

export async function hasRecordedPaymentRefund(record: Payment) {
  const db = await getDb();
  const refunds = await db
    .select()
    .from(creditTransaction)
    .where(
      and(
        eq(creditTransaction.userId, record.userId),
        eq(creditTransaction.type, CREDIT_TRANSACTION_TYPE.REFUND)
      )
    );
  return refunds.some(
    (refund) =>
      refundCreditDetails(refund.description)?.paymentRecordId === record.id
  );
}

export async function confirmRefundSubscriptionCancellation(record: Payment) {
  const db = await getDb();
  await db.transaction(async (tx) => {
    await lockUserCredits(tx, record.userId);
    const [current] = await tx
      .select()
      .from(payment)
      .where(eq(payment.id, record.id))
      .limit(1);
    if (!current) throw new Error(`取消续费后找不到付款记录：${record.id}`);
    await tx
      .update(payment)
      .set({
        cancelAtPeriodEnd: current.paid && current.status !== 'canceled',
        updatedAt: new Date(),
      })
      .where(eq(payment.id, current.id));
  });
}

/**
 * Get user's current credit balance
 * @param userId - User ID
 * @returns User's current credit balance
 */
export async function getUserCredits(userId: string): Promise<number> {
  const db = await getDb();
  const records = await db
    .select({ currentCredits: userCredit.currentCredits })
    .from(userCredit)
    .where(eq(userCredit.userId, userId))
    .limit(2);

  if (records.length > 1) {
    throw new Error(`Multiple credit balance records found for user ${userId}`);
  }

  return records[0]?.currentCredits ?? 0;
}

/**
 * Update user's current credit balance
 * @param userId - User ID
 * @param credits - New credit balance
 */
export async function updateUserCredits(userId: string, credits: number) {
  if (!userId || !Number.isInteger(credits) || credits < 0) {
    throw new Error(`Invalid credit balance for user ${userId}: ${credits}`);
  }

  const db = await getDb();
  await db.transaction(async (tx) => {
    await lockUserCredits(tx, userId);
    const records = await tx
      .select({ id: userCredit.id })
      .from(userCredit)
      .where(eq(userCredit.userId, userId))
      .limit(2);

    if (records.length > 1) {
      throw new Error(
        `Multiple credit balance records found for user ${userId}`
      );
    }

    if (records[0]) {
      await tx
        .update(userCredit)
        .set({ currentCredits: credits, updatedAt: new Date() })
        .where(eq(userCredit.id, records[0].id));
      return;
    }

    await tx.insert(userCredit).values({
      id: randomUUID(),
      userId,
      currentCredits: credits,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  });
}

/**
 * Write a credit transaction record
 * @param params - Credit transaction parameters
 */
async function saveCreditTransaction(
  tx: CreditDatabaseTransaction,
  {
    userId,
    type,
    amount,
    description,
    paymentId,
    idempotencyKey,
    expirationDate,
    consumedGrants,
  }: {
    userId: string;
    type: string;
    amount: number;
    description: string;
    paymentId?: string;
    idempotencyKey?: string;
    expirationDate?: Date;
    consumedGrants?: Record<string, number>;
  }
) {
  if (!userId || !type || !description) {
    console.error(
      'saveCreditTransaction, invalid params',
      userId,
      type,
      description
    );
    throw new Error('saveCreditTransaction, invalid params');
  }
  if (!Number.isFinite(amount) || amount === 0) {
    console.error('saveCreditTransaction, invalid amount', userId, amount);
    throw new Error('saveCreditTransaction, invalid amount');
  }
  const [record] = await tx
    .insert(creditTransaction)
    .values({
      id: randomUUID(),
      userId,
      type,
      amount,
      // remaining amount is the same as amount for earn transactions
      // remaining amount is null for spend transactions
      remainingAmount: amount > 0 ? amount : null,
      description,
      paymentId,
      idempotencyKey,
      expirationDate,
      consumedGrants,
      createdAt: new Date(),
      updatedAt: new Date(),
    })
    .returning({ id: creditTransaction.id });
  return record;
}

/**
 * Add credits (registration, monthly, purchase, etc.)
 * @param params - Credit creation parameters
 */
export async function addCredits({
  userId,
  amount,
  type,
  description,
  paymentId,
  idempotencyKey,
  expireDays,
  transaction,
}: {
  userId: string;
  amount: number;
  type: string;
  description: string;
  paymentId?: string;
  idempotencyKey: string;
  expireDays?: number;
  transaction?: CreditDatabaseTransaction;
}) {
  if (!userId || !type || !description || !idempotencyKey) {
    throw new Error(`Invalid credit grant details for user ${userId}`);
  }
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new Error(`Invalid credit amount for user ${userId}: ${amount}`);
  }
  if (
    expireDays !== undefined &&
    (!Number.isFinite(expireDays) || expireDays <= 0)
  ) {
    throw new Error(
      `Invalid credit expiration for user ${userId}: ${expireDays}`
    );
  }

  const grantInTransaction = async (tx: CreditDatabaseTransaction) => {
    if (!websiteConfig.credits.enableCredits) return false;
    await lockUserCredits(tx, userId);
    if (
      type === CREDIT_TRANSACTION_TYPE.SUBSCRIPTION_RENEWAL &&
      paymentId &&
      (await isSubscriptionPaymentRefunded(userId, paymentId, tx))
    )
      return false;
    const transaction = await tx
      .insert(creditTransaction)
      .values({
        id: randomUUID(),
        userId,
        type,
        amount,
        remainingAmount: amount,
        consumedAmount: 0,
        description,
        paymentId,
        idempotencyKey,
        expirationDate: expireDays
          ? addDays(new Date(), expireDays)
          : undefined,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .onConflictDoNothing({ target: creditTransaction.idempotencyKey })
      .returning({ id: creditTransaction.id });

    if (transaction.length === 0) return false;

    const balances = await tx
      .select({ id: userCredit.id })
      .from(userCredit)
      .where(eq(userCredit.userId, userId))
      .limit(2);

    if (balances.length > 1) {
      throw new Error(
        `Multiple credit balance records found for user ${userId}`
      );
    }

    if (balances[0]) {
      await tx
        .update(userCredit)
        .set({
          currentCredits: sql`${userCredit.currentCredits} + ${amount}`,
          updatedAt: new Date(),
        })
        .where(eq(userCredit.id, balances[0].id));
    } else {
      await tx.insert(userCredit).values({
        id: randomUUID(),
        userId,
        currentCredits: amount,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    if (paymentId) await applyRecordedPaymentRefund(tx, userId, paymentId);
    return true;
  };
  // 支付回调可让余额、积分流水和付款状态共同提交；旧调用仍自行开启事务。
  if (transaction) return grantInTransaction(transaction);
  const db = await getDb();
  return db.transaction(grantInTransaction);
}

/**
 * Check if user has enough credits
 * @param userId - User ID
 * @param requiredCredits - Required credits
 */
export async function hasEnoughCredits({
  userId,
  requiredCredits,
}: {
  userId: string;
  requiredCredits: number;
}) {
  const balance = await getUserCredits(userId);
  return balance >= requiredCredits;
}

/**
 * Consume credits (FIFO, by expiration)
 * @param params - Credit consumption parameters
 */
export async function consumeCredits({
  userId,
  amount,
  description,
  transaction,
  idempotencyKey,
}: {
  userId: string;
  amount: number;
  description: string;
  transaction?: CreditDatabaseTransaction;
  idempotencyKey?: string;
}) {
  if (!userId || !description || !Number.isInteger(amount) || amount <= 0) {
    throw new Error(`Invalid credit consumption for user ${userId}: ${amount}`);
  }

  const now = new Date();
  const consumeInTransaction = async (tx: CreditDatabaseTransaction) => {
    await lockUserCredits(tx, userId);
    if (idempotencyKey) {
      const [previous] = await tx
        .select({ id: creditTransaction.id })
        .from(creditTransaction)
        .where(eq(creditTransaction.idempotencyKey, idempotencyKey))
        .limit(1);
      if (previous) return;
    }

    const balances = await tx
      .select({ id: userCredit.id, currentCredits: userCredit.currentCredits })
      .from(userCredit)
      .where(eq(userCredit.userId, userId))
      .limit(2);

    if (balances.length > 1) {
      throw new Error(
        `Multiple credit balance records found for user ${userId}`
      );
    }

    const balance = balances[0];
    if (!balance || balance.currentCredits < amount) {
      throw new Error(`Insufficient credits for user ${userId}: ${amount}`);
    }

    const transactions = await tx
      .select()
      .from(creditTransaction)
      .where(
        and(
          eq(creditTransaction.userId, userId),
          not(eq(creditTransaction.type, CREDIT_TRANSACTION_TYPE.USAGE)),
          not(eq(creditTransaction.type, CREDIT_TRANSACTION_TYPE.EXPIRE)),
          gt(creditTransaction.remainingAmount, 0),
          or(
            isNull(creditTransaction.expirationDate),
            gt(creditTransaction.expirationDate, now)
          )
        )
      )
      .orderBy(
        asc(creditTransaction.expirationDate),
        asc(creditTransaction.createdAt)
      );

    const refundReservations = await tx
      .select()
      .from(paymentRefundRequest)
      .where(
        and(
          eq(paymentRefundRequest.userId, userId),
          inArray(paymentRefundRequest.status, [
            'submitting',
            'pending',
            'review',
            'unknown',
          ])
        )
      );
    const reservedGrantIds = new Set(
      refundReservations.flatMap((request) =>
        Object.keys(request.reclaimByGrant)
      )
    );
    const spendable = transactions.filter(
      (entry) => !reservedGrantIds.has(entry.id)
    );
    if (
      spendable.reduce((sum, entry) => sum + (entry.remainingAmount ?? 0), 0) <
        amount &&
      reservedGrantIds.size
    )
      throw new Error('部分积分正在退款处理中，暂时不能使用这些积分');
    let remainingToDeduct = amount;
    const consumedGrants: Record<string, number> = {};
    for (const transaction of spendable) {
      if (remainingToDeduct <= 0) break;
      const remainingAmount = transaction.remainingAmount ?? 0;
      const deductFromThis = Math.min(remainingAmount, remainingToDeduct);
      consumedGrants[transaction.id] = deductFromThis;
      await tx
        .update(creditTransaction)
        .set({
          remainingAmount: remainingAmount - deductFromThis,
          consumedAmount: (transaction.consumedAmount ?? 0) + deductFromThis,
          updatedAt: now,
        })
        .where(eq(creditTransaction.id, transaction.id));
      remainingToDeduct -= deductFromThis;
    }

    if (remainingToDeduct > 0) {
      throw new Error(
        `Credit ledger is short for user ${userId}: ${remainingToDeduct}`
      );
    }

    await tx
      .update(userCredit)
      .set({ currentCredits: balance.currentCredits - amount, updatedAt: now })
      .where(eq(userCredit.id, balance.id));

    await saveCreditTransaction(tx, {
      userId,
      type: CREDIT_TRANSACTION_TYPE.USAGE,
      amount: -amount,
      description,
      idempotencyKey,
      consumedGrants,
    });
  };
  if (transaction) return consumeInTransaction(transaction);
  const db = await getDb();
  return db.transaction(consumeInTransaction);
}

/**
 * Process expired credits
 * @param userId - User ID
 * @deprecated This function is no longer used, see distribute.ts instead
 */
export async function processExpiredCredits(userId: string) {
  return processExpiredCreditsForUsers([userId]);
}

export async function processExpiredCreditsForUsers(userIds: string[]) {
  const db = await getDb();
  const now = new Date();
  let processedCount = 0;
  let totalExpiredCredits = 0;

  for (const userId of [...new Set(userIds)]) {
    const expiredTotal = await db.transaction(async (tx) => {
      await lockUserCredits(tx, userId);
      const transactions = await tx
        .select()
        .from(creditTransaction)
        .where(
          and(
            eq(creditTransaction.userId, userId),
            not(eq(creditTransaction.type, CREDIT_TRANSACTION_TYPE.USAGE)),
            not(eq(creditTransaction.type, CREDIT_TRANSACTION_TYPE.EXPIRE)),
            not(isNull(creditTransaction.expirationDate)),
            isNull(creditTransaction.expirationDateProcessedAt),
            gt(creditTransaction.remainingAmount, 0),
            lt(creditTransaction.expirationDate, now)
          )
        );
      const total = transactions.reduce(
        (sum, transaction) => sum + (transaction.remainingAmount ?? 0),
        0
      );
      if (total === 0) return 0;

      for (const transaction of transactions) {
        await tx
          .update(creditTransaction)
          .set({
            remainingAmount: 0,
            expirationDateProcessedAt: now,
            updatedAt: now,
          })
          .where(eq(creditTransaction.id, transaction.id));
      }

      const balances = await tx
        .select({
          id: userCredit.id,
          currentCredits: userCredit.currentCredits,
        })
        .from(userCredit)
        .where(eq(userCredit.userId, userId))
        .limit(2);
      if (balances.length > 1) {
        throw new Error(
          `Multiple credit balance records found for user ${userId}`
        );
      }
      if (balances[0]) {
        await tx
          .update(userCredit)
          .set({
            currentCredits: Math.max(0, balances[0].currentCredits - total),
            updatedAt: now,
          })
          .where(eq(userCredit.id, balances[0].id));
      }
      await saveCreditTransaction(tx, {
        userId,
        type: CREDIT_TRANSACTION_TYPE.EXPIRE,
        amount: -total,
        description: `Expire credits: ${total}`,
      });
      return total;
    });

    processedCount++;
    totalExpiredCredits += expiredTotal;
  }

  return { processedCount, totalExpiredCredits };
}

/**
 * Check if specific type of credits can be added for a user based on transaction history
 * @param userId - User ID
 * @param creditType - Type of credit transaction to check
 */
export async function canAddCreditsByType(
  userId: string,
  creditType: string,
  grantDate = new Date(),
  transaction?: CreditDatabaseTransaction
) {
  const db = transaction ?? (await getDb());
  const now = grantDate;
  const existingTransaction = await db
    .select()
    .from(creditTransaction)
    .where(
      or(
        eq(
          creditTransaction.idempotencyKey,
          getMonthlyCreditKey(creditType, userId, now)
        ),
        and(
          eq(creditTransaction.userId, userId),
          eq(creditTransaction.type, creditType),
          sql`EXTRACT(MONTH FROM ${creditTransaction.createdAt}) = ${now.getMonth() + 1}`,
          sql`EXTRACT(YEAR FROM ${creditTransaction.createdAt}) = ${now.getFullYear()}`
        )
      )
    )
    .limit(1);

  return existingTransaction.length === 0;
}

/**
 * Check if subscription credits can be added for a user based on last refresh time
 * @param userId - User ID
 */

/**
 * Add register gift credits
 * @param userId - User ID
 */
export async function addRegisterGiftCredits(userId: string) {
  const gift = websiteConfig.credits.registerGiftCredits;
  if (
    !websiteConfig.credits.enableCredits ||
    !gift.enable ||
    gift.amount <= 0
  ) {
    return false;
  }

  return addCredits({
    userId,
    amount: gift.amount,
    type: CREDIT_TRANSACTION_TYPE.REGISTER_GIFT,
    description: `Register gift credits: ${gift.amount}`,
    idempotencyKey: `register-gift:${userId}`,
    expireDays: gift.expireDays,
  });
}

/**
 * Add free monthly credits
 * @param userId - User ID
 * @param planId - Plan ID
 */
export async function addMonthlyFreeCredits(userId: string, planId: string) {
  // NOTICE: make sure the free plan is not disabled and has credits enabled
  const pricePlan = findPlanByPlanId(planId);
  if (
    !websiteConfig.credits.enableCredits ||
    !pricePlan ||
    pricePlan.disabled ||
    !pricePlan.isFree ||
    !pricePlan.credits ||
    !pricePlan.credits.enable ||
    pricePlan.credits.amount <= 0
  ) {
    console.log(
      `addMonthlyFreeCredits, no credits configured for plan ${planId}`
    );
    return;
  }

  const now = new Date();
  if (
    !(await canAddCreditsByType(
      userId,
      CREDIT_TRANSACTION_TYPE.MONTHLY_REFRESH
    ))
  ) {
    return false;
  }
  const credits = pricePlan.credits.amount;
  return addCredits({
    userId,
    amount: credits,
    type: CREDIT_TRANSACTION_TYPE.MONTHLY_REFRESH,
    description: `Free monthly credits: ${credits} for ${now.getFullYear()}-${now.getMonth() + 1}`,
    idempotencyKey: getMonthlyCreditKey(
      CREDIT_TRANSACTION_TYPE.MONTHLY_REFRESH,
      userId,
      now
    ),
    expireDays: pricePlan.credits.expireDays,
  });
}

/**
 * Add subscription credits
 * @param userId - User ID
 * @param priceId - Price ID
 */
export async function addSubscriptionCredits(
  userId: string,
  priceId: string,
  grantDate = new Date(),
  paymentId?: string,
  transaction?: CreditDatabaseTransaction
) {
  // NOTICE: the price plan maybe disabled, but we still need to add credits for existing users
  if (!websiteConfig.credits.enableCredits) return;
  const pricePlan = findPlanByPriceId(priceId);
  if (!pricePlan)
    throw new Error(
      `订阅积分找不到套餐：用户 ${userId}，付款 ${paymentId ?? '缺失'}，价格 ${priceId}`
    );
  if (
    // pricePlan.disabled ||
    !pricePlan.credits ||
    !pricePlan.credits.enable ||
    pricePlan.credits.amount <= 0
  ) {
    console.log(
      `addSubscriptionCredits, no credits configured for plan ${priceId}`
    );
    return;
  }

  const price = findConfiguredPriceById(priceId);
  if (!price)
    throw new Error(
      `订阅积分找不到价格周期：用户 ${userId}，付款 ${paymentId ?? '缺失'}，价格 ${priceId}`
    );
  if (price.interval === PlanIntervals.YEAR) {
    if (!paymentId)
      throw new Error(`年付缺少成功付款编号：${userId}/${priceId}`);
    return addFirstYearlySubscriptionCredits(
      userId,
      priceId,
      grantDate,
      paymentId,
      transaction
    );
  }

  // 所有支付商共用订单防重；旧月度记录也按付款编号识别，避免切换规则后重复发放。
  if (paymentId) {
    const { amount: credits, expireDays } = pricePlan.credits;
    const grantPaymentCredits = async (tx: CreditDatabaseTransaction) => {
      await lockUserCredits(tx, userId);
      const [existing] = await tx
        .select({ id: creditTransaction.id })
        .from(creditTransaction)
        .where(
          and(
            eq(creditTransaction.userId, userId),
            eq(creditTransaction.paymentId, paymentId),
            eq(
              creditTransaction.type,
              CREDIT_TRANSACTION_TYPE.SUBSCRIPTION_RENEWAL
            )
          )
        )
        .limit(1);
      if (existing) return false;

      return addCredits({
        userId,
        amount: credits,
        type: CREDIT_TRANSACTION_TYPE.SUBSCRIPTION_RENEWAL,
        description: `Subscription renewal credits: ${credits} for ${grantDate.getFullYear()}-${grantDate.getMonth() + 1}`,
        paymentId,
        transaction: tx,
        idempotencyKey: `payment:${CREDIT_TRANSACTION_TYPE.SUBSCRIPTION_RENEWAL}:${userId}:${paymentId}`,
        expireDays,
      });
    };
    if (transaction) return grantPaymentCredits(transaction);
    const db = await getDb();
    return db.transaction(grantPaymentCredits);
  }

  const month = grantDate.getMonth() + 1;
  if (
    !(await canAddCreditsByType(
      userId,
      CREDIT_TRANSACTION_TYPE.SUBSCRIPTION_RENEWAL,
      grantDate,
      transaction
    ))
  ) {
    return false;
  }
  const credits = pricePlan.credits.amount;
  return addCredits({
    userId,
    amount: credits,
    type: CREDIT_TRANSACTION_TYPE.SUBSCRIPTION_RENEWAL,
    description: `Subscription renewal credits: ${credits} for ${grantDate.getFullYear()}-${month}`,
    paymentId,
    transaction,
    idempotencyKey: getMonthlyCreditKey(
      CREDIT_TRANSACTION_TYPE.SUBSCRIPTION_RENEWAL,
      userId,
      grantDate
    ),
    expireDays: pricePlan.credits.expireDays,
  });
}

async function addFirstYearlySubscriptionCredits(
  userId: string,
  priceId: string,
  purchasedAt: Date,
  paymentId: string,
  transaction?: CreditDatabaseTransaction
) {
  const firstPeriod = getYearlyCreditPeriods(purchasedAt)[0];
  const credits = findPlanByPriceId(priceId)!.credits!;
  const grantFirstPeriod = async (tx: CreditDatabaseTransaction) => {
    await lockUserCredits(tx, userId);
    const [existing] = await tx
      .select({ id: creditTransaction.id })
      .from(creditTransaction)
      .where(
        and(
          eq(creditTransaction.userId, userId),
          eq(creditTransaction.paymentId, paymentId),
          eq(
            creditTransaction.type,
            CREDIT_TRANSACTION_TYPE.SUBSCRIPTION_RENEWAL
          )
        )
      )
      .limit(1);
    if (existing) return false;
    return addCredits({
      userId,
      amount: credits.amount,
      type: CREDIT_TRANSACTION_TYPE.SUBSCRIPTION_RENEWAL,
      description: `年付订阅第 1/12 期积分：${credits.amount}，应发时间：${firstPeriod.dueAt.toISOString()}`,
      paymentId,
      idempotencyKey: getYearlyCreditKey(userId, paymentId, 1, purchasedAt),
      expireDays: credits.expireDays,
      transaction: tx,
    });
  };
  if (transaction) return grantFirstPeriod(transaction);
  const db = await getDb();
  return db.transaction(grantFirstPeriod);
}

/**
 * Add lifetime monthly credits
 * @param userId - User ID
 * @param priceId - Price ID
 */
export async function addLifetimeMonthlyCredits(
  userId: string,
  priceId: string,
  grantDate = new Date(),
  paymentId?: string,
  transaction?: CreditDatabaseTransaction
) {
  // NOTICE: make sure the lifetime plan is not disabled and has credits enabled
  const pricePlan = findPlanByPriceId(priceId);
  if (
    !websiteConfig.credits.enableCredits ||
    !pricePlan ||
    !pricePlan.isLifetime ||
    pricePlan.disabled ||
    !pricePlan.credits ||
    !pricePlan.credits.enable ||
    pricePlan.credits.amount <= 0
  ) {
    console.log(
      `addLifetimeMonthlyCredits, no credits configured for plan ${priceId}`
    );
    return;
  }

  if (
    !(await canAddCreditsByType(
      userId,
      CREDIT_TRANSACTION_TYPE.LIFETIME_MONTHLY,
      grantDate,
      transaction
    ))
  ) {
    return false;
  }
  const credits = pricePlan.credits.amount;
  return addCredits({
    userId,
    amount: credits,
    type: CREDIT_TRANSACTION_TYPE.LIFETIME_MONTHLY,
    description: `Lifetime monthly credits: ${credits} for ${grantDate.getFullYear()}-${grantDate.getMonth() + 1}`,
    paymentId,
    transaction,
    idempotencyKey: getMonthlyCreditKey(
      CREDIT_TRANSACTION_TYPE.LIFETIME_MONTHLY,
      userId,
      grantDate
    ),
    expireDays: pricePlan.credits.expireDays,
  });
}
