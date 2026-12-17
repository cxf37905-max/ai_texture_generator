import { randomUUID } from 'crypto';
import { websiteConfig } from '@/config/website';
import { getDb } from '@/db';
import { creditTransaction, payment, user, userCredit } from '@/db/schema';
import {
  findConfiguredPriceById,
  findPlanByPriceId,
  getAllPricePlans,
} from '@/lib/price-plan';
import { PaymentTypes, PlanIntervals } from '@/payment/types';
import { addDays } from 'date-fns';
import { and, eq, gt, inArray, isNull, lt, not, or, sql } from 'drizzle-orm';
import {
  addCredits,
  applyRecordedPaymentRefund,
  canAddCreditsByType,
} from './credits';
import {
  getCurrentYearlyCreditPeriod,
  getYearlyCreditKey,
  readYearlyCreditPurchaseDate,
} from './yearly-credit-periods';
import { CREDIT_TRANSACTION_TYPE } from './types';

type MonthlyCreditRecipient = {
  userId: string;
  priceId: string;
  paymentId?: string;
};
type CreditTransactionDatabase = Parameters<
  Parameters<Awaited<ReturnType<typeof getDb>>['transaction']>[0]
>[0];

async function isLinkedPaymentActive(
  tx: CreditTransactionDatabase,
  userId: string,
  priceId: string,
  paymentId?: string
) {
  const credits = findPlanByPriceId(priceId)?.credits;
  if (
    !websiteConfig.credits.enableCredits ||
    !credits?.enable ||
    !Number.isInteger(credits.amount) ||
    credits.amount <= 0
  )
    return false;
  if (!paymentId) return true;
  // 与退款回调共用用户锁，防止先查询到付费状态、退款后又按旧快照发积分。
  const records = await tx
    .select({ id: payment.id })
    .from(payment)
    .where(
      and(
        eq(payment.userId, userId),
        eq(payment.priceId, priceId),
        eq(payment.invoiceId, paymentId),
        eq(payment.paid, true),
        or(eq(payment.status, 'active'), eq(payment.status, 'completed')),
        or(
          eq(payment.type, PaymentTypes.ONE_TIME),
          gt(payment.periodEnd, new Date())
        )
      )
    )
    .limit(1);
  return records.length > 0;
}

async function getYearlyCreditRecipients() {
  const db = await getDb();
  // 年付逐笔查询，避免用户后来购买月付或其他年付时挡住原付款。
  const records = await db
    .select({
      userId: payment.userId,
      priceId: payment.priceId,
      paymentId: payment.invoiceId,
      interval: payment.interval,
      type: payment.type,
    })
    .from(payment)
    .innerJoin(user, eq(user.id, payment.userId))
    .where(
      and(
        eq(payment.paid, true),
        or(
          eq(payment.status, 'active'),
          eq(payment.status, 'trialing'),
          eq(payment.status, 'completed')
        ),
        or(
          eq(payment.type, PaymentTypes.ONE_TIME),
          gt(payment.periodEnd, new Date())
        ),
        or(isNull(user.banned), eq(user.banned, false))
      )
    );
  const recipients: MonthlyCreditRecipient[] = [];
  let errorCount = 0;
  for (const record of records) {
    const plan = findPlanByPriceId(record.priceId);
    const price = findConfiguredPriceById(record.priceId);
    if (
      websiteConfig.credits.enableCredits &&
      record.type === PaymentTypes.SUBSCRIPTION &&
      record.interval === PlanIntervals.YEAR &&
      (!plan || (plan.credits?.enable && !price))
    ) {
      errorCount++;
      console.error(
        `年付套餐识别失败：用户 ${record.userId}，付款 ${record.paymentId ?? '缺失'}，价格 ${record.priceId}`
      );
      continue;
    }
    if (
      !plan ||
      plan.isFree ||
      plan.isLifetime ||
      !plan.credits?.enable ||
      price?.interval !== PlanIntervals.YEAR
    )
      continue;
    recipients.push({ ...record, paymentId: record.paymentId ?? undefined });
  }
  return { recipients, errorCount };
}

/**
 * Distribute credits to all users based on their plan type
 * This function is designed to be called by a cron job
 */
export async function distributeCreditsToAllUsers() {
  console.log('>>> distribute credits start');

  // Process expired credits first before distributing new credits
  console.log('Processing expired credits before distribution...');
  const expiredResult = await batchProcessExpiredCredits();
  console.log('Expired credits processed:', expiredResult);
  if (expiredResult.errorCount > 0) {
    const { message } = await import('@/operations/alerts');
    await message('积分到期处理异常，请查看积分任务日志。');
  }

  const db = await getDb();

  // Get all users with their current active payments/subscriptions in a single query
  // This uses a LEFT JOIN to get users and their latest active payment in one query
  const latestPaymentQuery = db
    .select({
      userId: payment.userId,
      priceId: payment.priceId,
      status: payment.status,
      paid: payment.paid,
      createdAt: payment.createdAt,
      invoiceId: payment.invoiceId,
      rowNumber:
        sql<number>`ROW_NUMBER() OVER (PARTITION BY ${payment.userId} ORDER BY ${payment.createdAt} DESC)`.as(
          'row_number'
        ),
    })
    .from(payment)
    .where(
      and(
        or(
          // Active subscriptions
          and(eq(payment.status, 'active'), eq(payment.paid, true)),
          // Trial subscriptions
          and(eq(payment.status, 'trialing'), eq(payment.paid, true)),
          // Completed lifetime payments
          and(eq(payment.status, 'completed'), eq(payment.paid, true))
        ),
        or(
          eq(payment.type, PaymentTypes.ONE_TIME),
          gt(payment.periodEnd, new Date())
        )
      )
    )
    .as('latest_payment');

  const usersWithPayments = await db
    .select({
      userId: user.id,
      email: user.email,
      name: user.name,
      priceId: latestPaymentQuery.priceId,
      paymentPaid: latestPaymentQuery.paid,
      paymentStatus: latestPaymentQuery.status,
      paymentCreatedAt: latestPaymentQuery.createdAt,
      paymentInvoiceId: latestPaymentQuery.invoiceId,
    })
    .from(user)
    .leftJoin(
      latestPaymentQuery,
      and(
        eq(user.id, latestPaymentQuery.userId),
        eq(latestPaymentQuery.rowNumber, 1)
      )
    )
    .where(or(isNull(user.banned), eq(user.banned, false)));

  console.log('distribute credits, users count:', usersWithPayments.length);

  const usersCount = usersWithPayments.length;
  let processedCount = 0;
  let errorCount = 0;

  // Separate users by their plan type for batch processing
  const freeUserIds: string[] = [];
  const lifetimeUsers: MonthlyCreditRecipient[] = [];

  usersWithPayments.forEach((userRecord) => {
    // Check if user has valid payment (active subscription or completed lifetime payment)
    if (
      userRecord.priceId &&
      userRecord.paymentPaid &&
      userRecord.paymentStatus &&
      (userRecord.paymentStatus === 'active' ||
        userRecord.paymentStatus === 'trialing' ||
        userRecord.paymentStatus === 'completed')
    ) {
      // 终身月度积分仍沿用原来的最新付款筛选。
      const paymentId = userRecord.paymentInvoiceId ?? undefined;
      // User has valid payment - check what type
      const pricePlan = findPlanByPriceId(userRecord.priceId);
      if (pricePlan?.isLifetime && pricePlan?.credits?.enable) {
        lifetimeUsers.push({
          userId: userRecord.userId,
          priceId: userRecord.priceId,
          paymentId,
        });
      }
    } else {
      // User has no valid payment - add free monthly credits if enabled
      freeUserIds.push(userRecord.userId);
    }
  });

  const yearlyResult = await getYearlyCreditRecipients();
  const yearlyUsers = yearlyResult.recipients;
  errorCount += yearlyResult.errorCount;
  console.log(
    `distribute credits, lifetime users: ${lifetimeUsers.length}, free users: ${freeUserIds.length}, yearly users: ${yearlyUsers.length}`
  );

  const batchSize = 100;

  // Process free users in batches
  for (let i = 0; i < freeUserIds.length; i += batchSize) {
    const batch = freeUserIds.slice(i, i + batchSize);
    try {
      await batchAddMonthlyFreeCredits(batch);
      processedCount += batch.length;
    } catch (error) {
      console.error(
        `batchAddMonthlyFreeCredits error for batch ${i / batchSize + 1}:`,
        error
      );
      errorCount += batch.length;
    }

    // Log progress for large datasets
    if (freeUserIds.length > 1000) {
      console.log(
        `free credits progress: ${Math.min(i + batchSize, freeUserIds.length)}/${freeUserIds.length}`
      );
    }
  }

  // Process lifetime users in batches
  for (let i = 0; i < lifetimeUsers.length; i += batchSize) {
    const batch = lifetimeUsers.slice(i, i + batchSize);
    try {
      await batchAddLifetimeMonthlyCredits(batch);
      processedCount += batch.length;
    } catch (error) {
      console.error(
        `batchAddLifetimeMonthlyCredits error for batch ${i / batchSize + 1}:`,
        error
      );
      errorCount += batch.length;
    }

    // Log progress for large datasets
    if (lifetimeUsers.length > 1000) {
      console.log(
        `lifetime credits progress: ${Math.min(i + batchSize, lifetimeUsers.length)}/${lifetimeUsers.length}`
      );
    }
  }

  // Process yearly subscription users in batches
  for (let i = 0; i < yearlyUsers.length; i += batchSize) {
    const batch = yearlyUsers.slice(i, i + batchSize);
    try {
      const result = await batchAddYearlyUsersMonthlyCredits(batch);
      processedCount += result.processedCount;
      errorCount += result.errorCount;
    } catch (error) {
      console.error(
        `batchAddYearlyUsersMonthlyCredits error for batch ${i / batchSize + 1}:`,
        error
      );
      errorCount += batch.length;
    }

    // Log progress for large datasets
    if (yearlyUsers.length > 1000) {
      console.log(
        `yearly subscription credits progress: ${Math.min(i + batchSize, yearlyUsers.length)}/${yearlyUsers.length}`
      );
    }
  }

  console.log(
    `<<< distribute credits end, users: ${usersCount}, processed: ${processedCount}, errors: ${errorCount}`
  );
  return { usersCount, processedCount, errorCount };
}

/**
 * Batch add monthly free credits to multiple users
 * @param userIds - Array of user IDs
 */
export async function batchAddMonthlyFreeCredits(userIds: string[]) {
  if (userIds.length === 0) {
    console.log('batchAddMonthlyFreeCredits, no users to add credits');
    return;
  }

  // NOTICE: make sure the free plan is not disabled and has credits enabled
  const pricePlans = getAllPricePlans();
  const freePlan = pricePlans.find(
    (plan) =>
      plan.isFree &&
      !plan.disabled &&
      plan.credits?.enable &&
      plan.credits?.amount > 0
  );
  if (!freePlan) {
    console.log('batchAddMonthlyFreeCredits, no available free plan');
    return;
  }

  const db = await getDb();
  const now = new Date();
  const credits = freePlan.credits?.amount || 0;
  const expireDays = freePlan.credits?.expireDays || 0;

  // Use transaction for data consistency
  let processedCount = 0;
  await db.transaction(async (tx) => {
    for (const userId of [...new Set(userIds)].sort()) {
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtextextended(${userId}, 0))`
      );
    }
    // Get all user credit records in one query
    const userCredits = await tx
      .select({
        userId: userCredit.userId,
        currentCredits: userCredit.currentCredits,
      })
      .from(userCredit)
      .where(inArray(userCredit.userId, userIds));

    // Create a map for quick lookup
    const userCreditMap = new Map(
      userCredits.map((record) => [record.userId, record])
    );
    if (userCreditMap.size !== userCredits.length) {
      throw new Error('Multiple credit balance records found in monthly batch');
    }

    // Check which users can receive credits based on transaction history
    const eligibleUserIds: string[] = [];
    for (const userId of [...new Set(userIds)].sort()) {
      const canAdd = await canAddCreditsByType(
        userId,
        CREDIT_TRANSACTION_TYPE.MONTHLY_REFRESH
      );
      if (canAdd) {
        eligibleUserIds.push(userId);
      }
    }

    if (eligibleUserIds.length === 0) {
      console.log('batchAddMonthlyFreeCredits, no eligible users');
      return;
    }

    processedCount = eligibleUserIds.length;
    const expirationDate = expireDays ? addDays(now, expireDays) : undefined;

    // Batch insert credit transactions
    const transactions = eligibleUserIds.map((userId) => ({
      id: randomUUID(),
      userId,
      type: CREDIT_TRANSACTION_TYPE.MONTHLY_REFRESH,
      idempotencyKey: `monthly:${CREDIT_TRANSACTION_TYPE.MONTHLY_REFRESH}:${userId}:${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`,
      amount: credits,
      remainingAmount: credits,
      description: `Free monthly credits: ${credits} for ${now.getFullYear()}-${now.getMonth() + 1}`,
      expirationDate,
      createdAt: now,
      updatedAt: now,
    }));

    await tx.insert(creditTransaction).values(transactions);

    // Prepare user credit updates
    const existingUserIds = eligibleUserIds.filter((userId) =>
      userCreditMap.has(userId)
    );
    const newUserIds = eligibleUserIds.filter(
      (userId) => !userCreditMap.has(userId)
    );

    // Insert new user credit records
    if (newUserIds.length > 0) {
      const newRecords = newUserIds.map((userId) => ({
        id: randomUUID(),
        userId,
        currentCredits: credits,
        createdAt: now,
        updatedAt: now,
      }));
      await tx.insert(userCredit).values(newRecords);
    }

    // Update existing user credit records
    if (existingUserIds.length > 0) {
      // Update each user individually to add credits to their existing balance
      for (const userId of existingUserIds) {
        const currentRecord = userCreditMap.get(userId);
        const newBalance = (currentRecord?.currentCredits || 0) + credits;
        await tx
          .update(userCredit)
          .set({
            currentCredits: newBalance,
            updatedAt: now,
          })
          .where(eq(userCredit.userId, userId));
      }
    }
  });

  console.log(
    `batchAddMonthlyFreeCredits, ${credits} credits for ${processedCount} users, date: ${now.getFullYear()}-${now.getMonth() + 1}`
  );
}

/**
 * Batch add lifetime monthly credits to multiple users
 * @param users - Array of user objects with userId and priceId
 */
export async function batchAddLifetimeMonthlyCredits(
  users: MonthlyCreditRecipient[]
) {
  if (users.length === 0) {
    console.log('batchAddLifetimeMonthlyCredits, no users to add credits');
    return;
  }

  const db = await getDb();
  const now = new Date();
  const paymentIds = new Map(
    users.map((recipient) => [recipient.userId, recipient.paymentId])
  );

  // Group users by their priceId to handle different lifetime plans
  const usersByPriceId = new Map<string, string[]>();
  users.forEach((user) => {
    if (!usersByPriceId.has(user.priceId)) {
      usersByPriceId.set(user.priceId, []);
    }
    usersByPriceId.get(user.priceId)!.push(user.userId);
  });

  let totalProcessedCount = 0;

  // Process each priceId group separately
  for (const [priceId, userIdsForPrice] of usersByPriceId) {
    const pricePlan = findPlanByPriceId(priceId);
    if (
      !pricePlan ||
      !pricePlan.isLifetime ||
      // pricePlan.disabled ||
      !pricePlan.credits?.enable ||
      !pricePlan.credits?.amount
    ) {
      console.log(
        `batchAddLifetimeMonthlyCredits, invalid plan for priceId: ${priceId}`
      );
      continue;
    }

    const credits = pricePlan.credits.amount;
    const expireDays = pricePlan.credits.expireDays;

    // Use transaction for data consistency
    let processedCount = 0;
    await db.transaction(async (tx) => {
      for (const userId of [...new Set(userIdsForPrice)].sort()) {
        await tx.execute(
          sql`select pg_advisory_xact_lock(hashtextextended(${userId}, 0))`
        );
      }
      // Get all user credit records in one query
      const userCredits = await tx
        .select({
          userId: userCredit.userId,
          currentCredits: userCredit.currentCredits,
        })
        .from(userCredit)
        .where(inArray(userCredit.userId, userIdsForPrice));

      // Create a map for quick lookup
      const userCreditMap = new Map(
        userCredits.map((record) => [record.userId, record])
      );
      if (userCreditMap.size !== userCredits.length) {
        throw new Error(
          `Multiple credit balance records found for lifetime plan ${priceId}`
        );
      }

      // Check which users can receive credits based on transaction history
      const eligibleUserIds: string[] = [];
      for (const userId of userIdsForPrice) {
        if (
          !(await isLinkedPaymentActive(
            tx,
            userId,
            priceId,
            paymentIds.get(userId)
          ))
        )
          continue;
        const canAdd = await canAddCreditsByType(
          userId,
          CREDIT_TRANSACTION_TYPE.LIFETIME_MONTHLY,
          now,
          tx
        );
        if (canAdd) {
          eligibleUserIds.push(userId);
        }
      }

      if (eligibleUserIds.length === 0) {
        console.log(
          `batchAddLifetimeMonthlyCredits, no eligible users for priceId: ${priceId}`
        );
        return;
      }

      processedCount = eligibleUserIds.length;
      const expirationDate = expireDays ? addDays(now, expireDays) : undefined;

      // Batch insert credit transactions
      const transactions = eligibleUserIds.map((userId: string) => ({
        id: randomUUID(),
        userId,
        type: CREDIT_TRANSACTION_TYPE.LIFETIME_MONTHLY,
        paymentId: paymentIds.get(userId),
        idempotencyKey: `monthly:${CREDIT_TRANSACTION_TYPE.LIFETIME_MONTHLY}:${userId}:${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`,
        amount: credits,
        remainingAmount: credits,
        description: `Lifetime monthly credits: ${credits} for ${now.getFullYear()}-${now.getMonth() + 1}`,
        expirationDate,
        createdAt: now,
        updatedAt: now,
      }));

      await tx.insert(creditTransaction).values(transactions);

      // Prepare user credit updates
      const existingUserIds = eligibleUserIds.filter((userId: string) =>
        userCreditMap.has(userId)
      );
      const newUserIds = eligibleUserIds.filter(
        (userId: string) => !userCreditMap.has(userId)
      );

      // Insert new user credit records
      if (newUserIds.length > 0) {
        const newRecords = newUserIds.map((userId: string) => ({
          id: randomUUID(),
          userId,
          currentCredits: credits,
          createdAt: now,
          updatedAt: now,
        }));
        await tx.insert(userCredit).values(newRecords);
      }

      // Update existing user credit records
      if (existingUserIds.length > 0) {
        // Update each user individually to add credits to their existing balance
        for (const userId of existingUserIds) {
          const currentRecord = userCreditMap.get(userId);
          const newBalance = (currentRecord?.currentCredits || 0) + credits;
          await tx
            .update(userCredit)
            .set({
              currentCredits: newBalance,
              updatedAt: now,
            })
            .where(eq(userCredit.userId, userId));
        }
      }
      for (const userId of eligibleUserIds) {
        const paymentId = paymentIds.get(userId);
        if (paymentId) await applyRecordedPaymentRefund(tx, userId, paymentId);
      }
    });

    totalProcessedCount += processedCount;
    console.log(
      `batchAddLifetimeMonthlyCredits, ${credits} credits for ${processedCount} users with priceId ${priceId}, date: ${now.getFullYear()}-${now.getMonth() + 1}`
    );
  }

  console.log(
    `batchAddLifetimeMonthlyCredits, total processed: ${totalProcessedCount} users`
  );
}

/**
 * Batch add monthly credits to yearly subscription users
 * @param users - Array of user objects with userId and priceId
 */
export async function batchAddYearlyUsersMonthlyCredits(
  users: MonthlyCreditRecipient[]
) {
  const result = { processedCount: 0, errorCount: 0 };
  if (users.length === 0) return result;
  const db = await getDb();
  const now = new Date();
  const recipientsByPriceId = new Map<string, MonthlyCreditRecipient[]>();
  for (const recipient of users) {
    const recipients = recipientsByPriceId.get(recipient.priceId) ?? [];
    recipients.push(recipient);
    recipientsByPriceId.set(recipient.priceId, recipients);
  }
  for (const [priceId, recipients] of recipientsByPriceId) {
    const planCredits = findPlanByPriceId(priceId)?.credits;
    // 只合并同一用户的同一笔付款，不合并该用户的其他付款。
    const uniqueRecipients = new Map(
      recipients.map((recipient) => [
        JSON.stringify([recipient.userId, recipient.paymentId]),
        recipient,
      ])
    );
    if (!planCredits?.enable) {
      result.processedCount += uniqueRecipients.size;
      continue;
    }
    let grantedCount = 0;
    for (const { userId, paymentId } of uniqueRecipients.values()) {
      try {
        // 每笔发放独立提交，失败只撤回这一笔的流水和余额。
        const granted = await db.transaction(async (tx) => {
          await tx.execute(
            sql`select pg_advisory_xact_lock(hashtextextended(${userId}, 0))`
          );
          if (!paymentId)
            throw new Error(`年付任务缺少成功付款编号：${userId}/${priceId}`);
          if (!(await isLinkedPaymentActive(tx, userId, priceId, paymentId)))
            return false;
          const yearlyGrants = await tx
            .select({ key: creditTransaction.idempotencyKey })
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
            );
          const firstPeriod = yearlyGrants.find(
            (grant) =>
              grant.key?.startsWith('yearly:SUBSCRIPTION_RENEWAL:') &&
              grant.key.endsWith(':1')
          );
          const purchasedAt = readYearlyCreditPurchaseDate(
            firstPeriod?.key ?? null,
            userId,
            paymentId
          );
          const period = getCurrentYearlyCreditPeriod(purchasedAt, now);
          // 这里只处理当前应发期；跨期漏发的补偿规则留待单独讨论。
          if (!period || period.number === 1) return false;
          return addCredits({
            userId,
            amount: planCredits.amount,
            type: CREDIT_TRANSACTION_TYPE.SUBSCRIPTION_RENEWAL,
            description: `年付订阅第 ${period.number}/12 期积分：${planCredits.amount}，应发时间：${period.dueAt.toISOString()}`,
            paymentId,
            idempotencyKey: getYearlyCreditKey(
              userId,
              paymentId,
              period.number,
              purchasedAt
            ),
            expireDays: planCredits.expireDays,
            transaction: tx,
          });
        });
        result.processedCount++;
        if (granted) grantedCount++;
      } catch (error) {
        // 事务已回滚这一笔；明确记录失败，继续检查其他付款。
        result.errorCount++;
        console.error(
          `年付积分发放失败：用户 ${userId}，付款 ${paymentId ?? '缺失'}，套餐 ${priceId}`,
          error
        );
      }
    }
    console.log(`年付积分任务：套餐 ${priceId}，本次发放 ${grantedCount} 笔`);
  }
  return result;
}

/**
 * Batch process expired credits for all users
 * This function is designed to be called by a cron job
 */
export async function batchProcessExpiredCredits() {
  console.log('>>> batch process expired credits start');

  const db = await getDb();
  const now = new Date();

  // Get all users who have credit transactions that can expire
  const usersWithExpirableCredits = await db
    .selectDistinct({
      userId: creditTransaction.userId,
    })
    .from(creditTransaction)
    .where(
      and(
        // Exclude usage and expire records (these are consumption/expiration logs)
        not(eq(creditTransaction.type, CREDIT_TRANSACTION_TYPE.USAGE)),
        not(eq(creditTransaction.type, CREDIT_TRANSACTION_TYPE.EXPIRE)),
        // Only include transactions with expirationDate set
        not(isNull(creditTransaction.expirationDate)),
        // Only include transactions not yet processed for expiration
        isNull(creditTransaction.expirationDateProcessedAt),
        // Only include transactions with remaining amount > 0
        gt(creditTransaction.remainingAmount, 0),
        // Only include expired transactions
        lt(creditTransaction.expirationDate, now)
      )
    );

  console.log(
    'batch process expired credits, users count:',
    usersWithExpirableCredits.length
  );

  const usersCount = usersWithExpirableCredits.length;
  let processedCount = 0;
  let errorCount = 0;
  let totalExpiredCredits = 0;

  const batchSize = 100;

  // Process users in batches
  for (let i = 0; i < usersWithExpirableCredits.length; i += batchSize) {
    const batch = usersWithExpirableCredits.slice(i, i + batchSize);
    try {
      const batchResult = await batchProcessExpiredCreditsForUsers(
        batch.map((user) => user.userId)
      );
      processedCount += batchResult.processedCount;
      totalExpiredCredits += batchResult.expiredCredits;
    } catch (error) {
      console.error(
        `batchProcessExpiredCredits error for batch ${i / batchSize + 1}:`,
        error
      );
      errorCount += batch.length;
    }

    // Log progress for large datasets
    if (usersWithExpirableCredits.length > 1000) {
      console.log(
        `expired credits progress: ${Math.min(i + batchSize, usersWithExpirableCredits.length)}/${usersWithExpirableCredits.length}`
      );
    }
  }

  console.log(
    `<<< batch process expired credits end, users: ${usersCount}, processed: ${processedCount}, errors: ${errorCount}, total expired credits: ${totalExpiredCredits}`
  );
  return { usersCount, processedCount, errorCount, totalExpiredCredits };
}

/**
 * Batch process expired credits for a group of users
 * @param userIds - Array of user IDs
 */
export async function batchProcessExpiredCreditsForUsers(userIds: string[]) {
  if (userIds.length === 0) {
    console.log('batchProcessExpiredCreditsForUsers, no users to process');
    return { processedCount: 0, expiredCredits: 0 };
  }

  const db = await getDb();
  const now = new Date();

  let totalProcessedCount = 0;
  let totalExpiredCredits = 0;

  // Use transaction for data consistency
  await db.transaction(async (tx) => {
    for (const userId of [...new Set(userIds)].sort()) {
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtextextended(${userId}, 0))`
      );
      // Get all credit transactions that can expire for this user
      const transactions = await tx
        .select()
        .from(creditTransaction)
        .where(
          and(
            eq(creditTransaction.userId, userId),
            // Exclude usage and expire records (these are consumption/expiration logs)
            not(eq(creditTransaction.type, CREDIT_TRANSACTION_TYPE.USAGE)),
            not(eq(creditTransaction.type, CREDIT_TRANSACTION_TYPE.EXPIRE)),
            // Only include transactions with expirationDate set
            not(isNull(creditTransaction.expirationDate)),
            // Only include transactions not yet processed for expiration
            isNull(creditTransaction.expirationDateProcessedAt),
            // Only include transactions with remaining amount > 0
            gt(creditTransaction.remainingAmount, 0),
            // Only include expired transactions
            lt(creditTransaction.expirationDate, now)
          )
        );

      let expiredTotal = 0;

      // Process expired credit transactions
      for (const transaction of transactions) {
        const remain = transaction.remainingAmount || 0;
        if (remain > 0) {
          expiredTotal += remain;
          await tx
            .update(creditTransaction)
            .set({
              remainingAmount: 0,
              expirationDateProcessedAt: now,
              updatedAt: now,
            })
            .where(eq(creditTransaction.id, transaction.id));
        }
      }

      if (expiredTotal > 0) {
        // Deduct expired credits from balance
        const current = await tx
          .select({
            id: userCredit.id,
            currentCredits: userCredit.currentCredits,
          })
          .from(userCredit)
          .where(eq(userCredit.userId, userId))
          .limit(2);

        if (current.length > 1) {
          throw new Error(
            `Multiple credit balance records found for user ${userId}`
          );
        }
        if (!current[0]) {
          throw new Error(`Credit balance record missing for user ${userId}`);
        }

        const newBalance = Math.max(
          0,
          current[0].currentCredits - expiredTotal
        );

        await tx
          .update(userCredit)
          .set({ currentCredits: newBalance, updatedAt: now })
          .where(eq(userCredit.id, current[0].id));

        // Write expire record
        await tx.insert(creditTransaction).values({
          id: randomUUID(),
          userId,
          type: CREDIT_TRANSACTION_TYPE.EXPIRE,
          amount: -expiredTotal,
          remainingAmount: null,
          description: `Expire credits: ${expiredTotal}`,
          createdAt: now,
          updatedAt: now,
        });

        totalExpiredCredits += expiredTotal;
        console.log(
          `batchProcessExpiredCreditsForUsers, ${expiredTotal} credits expired for user ${userId}`
        );
      }

      totalProcessedCount++;
    }
  });

  console.log(
    `batchProcessExpiredCreditsForUsers, processed ${totalProcessedCount} users, total expired credits: ${totalExpiredCredits}`
  );

  return {
    processedCount: totalProcessedCount,
    expiredCredits: totalExpiredCredits,
  };
}
