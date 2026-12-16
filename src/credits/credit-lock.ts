import type { getDb } from '@/db';
import { sql } from 'drizzle-orm';

type CreditDatabase = Awaited<ReturnType<typeof getDb>>;
export type CreditDatabaseTransaction = Parameters<
  Parameters<CreditDatabase['transaction']>[0]
>[0];

export async function lockUserCredits(
  tx: CreditDatabaseTransaction,
  userId: string
) {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${userId}, 0))`
  );
}
