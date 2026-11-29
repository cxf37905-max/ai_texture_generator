import { isSubscriptionPaymentRefunded } from '@/credits/credits';
import { getDb } from '@/db';
import { payment } from '@/db/schema';
import type { Payment } from '@/db/types';
import { eq, sql } from 'drizzle-orm';

// 状态回调与退款共用用户锁，退款成功后不能被迟到的激活或试用通知重新开通。
export async function updateSubscriptionState(
  subscriptionId: string,
  updates: Partial<Omit<Payment, 'id' | 'userId'>>
) {
  const db = await getDb();
  return db.transaction(async (tx) => {
    const [linked] = await tx
      .select()
      .from(payment)
      .where(eq(payment.subscriptionId, subscriptionId))
      .limit(1);
    if (!linked) return [];
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${linked.userId}, 0))`
    );
    const [current] = await tx
      .select()
      .from(payment)
      .where(eq(payment.id, linked.id))
      .limit(1);
    if (!current) throw new Error(`订阅状态更新时找不到付款：${linked.id}`);
    const refunded = current.invoiceId
      ? await isSubscriptionPaymentRefunded(
          current.userId,
          current.invoiceId,
          tx
        )
      : false;
    return tx
      .update(payment)
      .set(
        refunded
          ? {
              status: 'canceled',
              paid: false,
              cancelAtPeriodEnd: false,
              updatedAt: new Date(),
            }
          : updates
      )
      .where(eq(payment.id, current.id))
      .returning({ id: payment.id });
  });
}
