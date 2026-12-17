import { getDb } from '@/db';
import { operatingEvent } from '@/db/operations.schema';
import { sql } from 'drizzle-orm';
import DodoPayments from 'dodopayments';
import { falJobs } from './jobs';

async function falCosts(key: string, start: string) {
  const db = await getDb();
  const tasks = await db.execute(
    sql`select request_id,created_at at time zone 'UTC' as at from (${falJobs}) t where request_id is not null and created_at>=${start}::timestamptz at time zone 'UTC'`
  );
  if (!tasks.length) return;
  const ids = new Map(
    tasks.map((r) => [
      String(r.request_id),
      new Date(r.at instanceof Date ? r.at.getTime() : String(r.at)),
    ])
  );
  const totals = new Map<string, number>();
  let cursor = '';
  do {
    const url = new URL('https://api.fal.ai/v1/models/billing-events');
    url.searchParams.set('start', start);
    if (cursor) url.searchParams.set('cursor', cursor);
    const res = await fetch(url, {
      headers: { Authorization: 'Key ' + key },
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error('无法读取生成账单');
    const page = await res.json();
    for (const item of page.billing_events) {
      if (!ids.has(item.request_id)) continue;
      if (!Number.isFinite(item.cost_total)) throw new Error('账单金额无效');
      totals.set(
        item.request_id,
        (totals.get(item.request_id) ?? 0) + Math.round(item.cost_total * 1e6)
      );
    }
    if (page.next_cursor && page.next_cursor === cursor)
      throw new Error('账单分页异常');
    cursor = page.next_cursor;
  } while (cursor);
  if (totals.size)
    await db
      .insert(operatingEvent)
      .values(
        [...totals].map(([id, amount]) => ({
          kind: 'cost',
          id: 'cost:' + id,
          currency: 'USD',
          occurredAt: ids.get(id),
          amount,
        }))
      )
      .onConflictDoUpdate({
        target: operatingEvent.id,
        set: { amount: sql`excluded.amount` },
      });
}
async function paymentFees(key: string, start: string) {
  const db = await getDb();
  const payments = await db.execute(
    sql`select * from operating_event where kind in ('paid','refund') and occurred_at>=${start}::timestamptz`
  );
  if (!payments.length) return;
  const byId = new Map(payments.map((p) => [String(p.id).split(':')[1], p]));
  const dodo = new DodoPayments({
    bearerToken: key,
    environment: process.env.DODO_DEBUG === 'true' ? 'test_mode' : 'live_mode',
    timeout: 10000,
    maxRetries: 0,
  });
  for await (const item of dodo.balances.retrieveLedger({
    created_at_gte: start,
  })) {
    const payment = byId.get(item.reference_object_id ?? '');
    if (
      !payment ||
      ![
        'payment_fees',
        'refund_fees',
        'refund_fees_reversal',
        'dunning_fees',
        'payment_retry_fee',
        'abandoned_cart_recovery_fee',
      ].includes(item.event_type)
    )
      continue;
    await db
      .insert(operatingEvent)
      .values({
        id: 'fee:' + item.id,
        kind: 'fee',
        label: String(payment.label),
        currency: item.currency,
        amount: Math.abs(item.amount) * (item.is_credit ? -1 : 1),
        detail: { payment: payment.id },
        occurredAt: new Date(String(payment.occurred_at)),
      })
      .onConflictDoNothing();
  }
}
export async function reconcile(scheduled = false) {
  const start = new Date(Date.now() - 30 * 86400000).toISOString();
  const fal = process.env.FAL_BILLING_KEY || process.env.FAL_KEY;
  const dodo =
    process.env.DODO_BILLING_KEY || process.env.DODO_PAYMENTS_API_KEY;
  const results = await Promise.allSettled([
    ...(fal ? [falCosts(fal, start)] : []),
    ...(dodo ? [paymentFees(dodo, start)] : []),
  ]);
  return (
    (scheduled || results.length > 0) &&
    results.every((r) => r.status === 'fulfilled')
  );
}
