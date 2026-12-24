import 'server-only';
import { and, eq } from 'drizzle-orm';
import { addMonths, differenceInCalendarDays } from 'date-fns';
import { getDb } from '@/db';
import { account, creditTransaction } from '@/db/schema';
import { websiteConfig } from '@/config/website';
import type { SessionUser } from '@/lib/auth-types';
import { addCredits } from './credits';

// 仅在已验证的审核员首次登录时发放一次，没有付款、续费或管理权限。
export async function hasStudioReviewAccess(
  user: Pick<SessionUser, 'id' | 'email' | 'emailVerified'>
) {
  const email = process.env.WAFFO_REVIEW_EMAIL?.trim().toLowerCase();
  if (!email || !user.emailVerified || user.email.toLowerCase() !== email)
    return false;
  const db = await getDb();
  const [google] = await db
    .select({ id: account.id })
    .from(account)
    .where(and(eq(account.userId, user.id), eq(account.providerId, 'google')))
    .limit(1);
  if (!google) return false;
  const key = 'studio-review:waffo:v1';
  const grant = async () =>
    (
      await db
        .select({
          userId: creditTransaction.userId,
          expires: creditTransaction.expirationDate,
        })
        .from(creditTransaction)
        .where(eq(creditTransaction.idempotencyKey, key))
        .limit(1)
    )[0];
  let row = await grant();
  if (!row) {
    const now = new Date();
    await addCredits({
      userId: user.id,
      amount: websiteConfig.price.plans.studio.credits!.amount,
      type: 'REGISTER_GIFT',
      description: 'Studio review access for one month',
      idempotencyKey: key,
      expireDays: differenceInCalendarDays(addMonths(now, 1), now),
    });
    row = await grant();
  }
  return (
    row?.userId === user.id &&
    !!row.expires &&
    row.expires.getTime() > Date.now()
  );
}
