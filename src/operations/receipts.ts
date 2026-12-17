import { getDb } from '@/db';
import { operatingEvent } from '@/db/operations.schema';
import { findPaymentPriceKey } from '@/config/website';
import { sql } from 'drizzle-orm';
import { message } from './alerts';
import { money } from './money';

type Receipt = {
  id: string;
  kind: 'paid' | 'refund' | 'cancel';
  actor: string;
  price: string;
  at: Date;
  amount: number;
  currency: string;
  country?: string;
  subscription?: string | null;
  tax?: number | null;
};
export async function recordReceipt(r: Receipt) {
  const db = await getDb();
  const label = findPaymentPriceKey(r.price)?.key ?? '未匹配套餐';
  const rows = await db
    .insert(operatingEvent)
    .values({
      id: r.kind + ':' + r.id,
      kind: r.kind,
      actor: r.actor,
      label,
      occurredAt: r.at,
      amount: r.amount,
      currency: r.currency,
      detail: { country: r.country, subscription: r.subscription, tax: r.tax },
    })
    .onConflictDoNothing()
    .returning({ id: operatingEvent.id });
  if (!rows.length) return;
  const [info] = await db.execute(sql`select
(select count(*) from operating_event where kind='paid' and actor=${r.actor} and occurred_at<${r.at.toISOString()}::timestamptz and detail->>'subscription'=${r.subscription ?? null}) renew,
(select label from operating_event where kind='visit' and visitor=(select visitor from operating_event where kind='visit' and actor=${r.actor} order by occurred_at limit 1) order by occurred_at limit 1) source,
 (select label from operating_event where kind='visit' and actor=${r.actor} and label<>'直接或未知' order by occurred_at desc limit 1) lastsource,
 (select floor(extract(epoch from (${r.at.toISOString()}::timestamptz-(created_at at time zone 'UTC')))/3600) from "user" where id=${r.actor}) hours,
 (select sum(amount) from credit_transaction where payment_id=${r.id} and user_id=${r.actor} and amount>0) granted,
(select detail->>'os' from operating_event where kind='visit' and actor=${r.actor} order by occurred_at limit 1) device,
(select detail->>'entry' from operating_event where kind='checkout' and actor=${r.actor} and occurred_at<=${r.at.toISOString()}::timestamptz order by occurred_at desc limit 1) entry,
(select sum(amount) from operating_event where kind='paid' and currency=${r.currency} and occurred_at>=date_trunc('day',now(),'Asia/Shanghai')) total`);
  const title =
    r.kind === 'refund'
      ? '退款成功'
      : r.kind === 'cancel'
        ? '订阅取消或关闭续费'
        : Number(info.renew) > 0
          ? '订阅续费成功'
          : '付款成功';
  const region =
    r.country && /^[A-Z]{2}$/.test(r.country)
      ? new Intl.DisplayNames(['zh'], { type: 'region' }).of(r.country)
      : '未知';
  await message(
    [
      title,
      label.replace('Monthly', ' 月付').replace('Yearly', ' 年付'),
      r.kind === 'cancel'
        ? '请在后台查看权益到期时间'
        : '金额　' + money(r.amount, r.currency),
      '账单地区　' + region,
      '来源　' + (info.source ?? '未知') + ' · ' + (info.device ?? '未知设备'),
      r.kind === 'paid' && info.granted ? '累计已发积分　' + info.granted : '',
      r.kind === 'paid' && info.hours != null
        ? '注册至本次付款　' + info.hours + ' 小时'
        : '',
      info.lastsource ? '近期来源　' + info.lastsource : '',
      '最近结账入口　' +
        (info.entry === 'dialog' ? '支付弹窗' : (info.entry ?? '未知')),
      r.kind === 'paid'
        ? '今日累计收款　' + money(Number(info.total ?? 0), r.currency)
        : '',
    ]
      .filter(Boolean)
      .join('\n')
  );
}
