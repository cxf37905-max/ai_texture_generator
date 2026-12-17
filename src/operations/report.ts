import { getDb } from '@/db';
import { sql, type SQL } from 'drizzle-orm';
import { jobs } from './jobs';
import { reportPeriod } from './calendar';

export type Row = Record<string, string | number | null>;
export async function report(from?: string, to?: string, tab?: string) {
  const db = await getDb();
  const period = reportPeriod(from, to);
  const since = sql`${period.since}::timestamptz`,
    until = sql`${period.until}::timestamptz`;
  const run = async (q: SQL) => Array.from(await db.execute(q)) as Row[];
  const events = sql`select * from operating_event where occurred_at>=${since} and occurred_at<${until}`;
  const range = sql`created_at >= (${since} at time zone 'UTC') and created_at < (${until} at time zone 'UTC')`;
  const [
    days,
    traffic,
    accounts,
    income,
    features,
    credits,
    alerts,
    plans,
    cohorts,
    visitors,
  ] = await Promise.all([
    run(sql`with daily as (
select (occurred_at at time zone 'Asia/Shanghai')::date d,count(distinct visitor) filter(where kind='visit') visits,
sum(amount) filter(where kind='paid' and currency='USD') revenue,
sum(amount) filter(where kind='refund' and currency='USD') refunds,
sum(amount) filter(where kind='fee' and currency='USD') fees,
sum(amount) filter(where kind='cost') cost
from (${events}) e group by 1),
signups as (select (created_at+interval '8h')::date d,count(*) registered from "user" where ${range} group by 1)
select to_char(d,'YYYY-MM-DD') as day,visits,registered,revenue,refunds,fees,cost from generate_series(${period.start}::date::timestamp,${period.end}::date::timestamp,interval '1 day') g(d)
left join daily using(d) left join signups using(d) order by d`),
    tab !== '流量'
      ? []
      : run(sql`with v as (select first.* from (select distinct visitor from (${events}) e where kind='visit') seen cross join lateral (select visitor,label,detail from operating_event where kind='visit' and visitor=seen.visitor order by occurred_at limit 1) first),

firsts as (select distinct on(actor) actor,visitor from operating_event where kind='visit' and actor is not null order by actor,occurred_at),
counts as (select f.visitor,count(distinct u.id) filter(where u.created_at>=${since} at time zone 'UTC' and u.created_at<${until} at time zone 'UTC') registered,
count(distinct p.actor) buyers,sum(p.amount) filter(where currency='USD') revenue from firsts f join "user" u on u.id=f.actor left join (${events}) p on p.actor=f.actor and p.kind='paid' group by f.visitor)
select k,dim,count(*) visits,sum(registered) registered,sum(buyers) buyers,count(*) filter(where buyers>0) paying_visitors,sum(revenue) revenue from v left join counts using(visitor)
cross join lateral (values ('来源',v.label),('地区',v.detail->>'country'),('设备',v.detail->>'device'),('系统',v.detail->>'os'),('入口',v.detail->>'entry')) dims(k,dim)
group by k,dim order by visits desc`),
    run(sql`with e as (${events}), firstpay as (select actor,min(occurred_at) d from operating_event where kind='paid' and amount>0 group by actor),
active as (select * from payment where paid and type='subscription' and status in ('active','trialing') and period_end>now() at time zone 'UTC')
select
 (select count(distinct visitor) from operating_event where kind='visit' and occurred_at>=${period.previous}::timestamptz and occurred_at<${since}) priorvisits,
 (select count(*) from "user" where created_at>=${period.previous}::timestamptz at time zone 'UTC' and created_at<${since} at time zone 'UTC') priorregistered,
 (select count(*) from firstpay where d>=${period.previous}::timestamptz and d<${since}) priorbuyers,
 count(distinct visitor) filter(where kind='visit') visits,
count(distinct visitor) filter(where kind='free') freeusers,count(*) filter(where kind='free') free,
count(distinct visitor) filter(where kind='offer') offers,count(distinct visitor) filter(where kind='checkout') checkout,
count(distinct actor) filter(where kind='paid' and amount>0) buyers,
count(*) filter(where kind='cancel') cancellations,
(select count(*) from firstpay where d>=${since} and d<${until}) newbuyers,
(select count(*) from firstpay) everpaid,(select count(*) from "user") users,
(select count(distinct user_id) from active) active,(select count(distinct user_id) from active where cancel_at_period_end) stopping,
(select sum(current_credits) from user_credit) balance,
(select count(distinct user_id) from (${jobs}) j where ${range}) creators,
(select count(*) from "user" where ${range}) registered,
(select count(*) from (${jobs}) j where status in ('submitting','queued','saving')) pending,
(select count(distinct visitor) from e v where v.kind='visit' and exists(select 1 from operating_event old where old.visitor=v.visitor and old.kind='visit' and old.occurred_at<${since})) returning_users
from e`),
    run(sql`select label,currency,count(*) filter(where kind='paid') orders,
 count(*) filter(where kind='paid' and exists(select 1 from operating_event earlier where earlier.actor=e.actor and earlier.kind='paid' and earlier.occurred_at<e.occurred_at and earlier.detail->>'subscription'=e.detail->>'subscription')) renewals,count(distinct actor) filter(where kind='paid') buyers,
sum(amount) filter(where kind='paid') revenue,sum(amount) filter(where kind='refund') refunds,sum(amount) filter(where kind='fee') fees,
count(*) filter(where kind='paid' and not exists(select 1 from operating_event f where f.kind='fee' and f.detail->>'payment'=e.id and f.currency=e.currency)) unchecked
from (${events}) e where kind in ('paid','refund','fee') group by label,currency order by revenue desc`),
    run(sql`select feature,count(*) total,count(distinct user_id) users,count(*) filter(where status='completed') done,count(*) filter(where status='failed') failed,
count(*) filter(where status not in ('completed','failed')) pending,
sum(credits) filter(where status<>'failed') spent,round(avg(extract(epoch from completed_at-created_at)) filter(where status='completed')) seconds,
sum(c.amount) cost,count(*) filter(where status<>'failed' and c.id is null) missing
from (${jobs}) j left join operating_event c on c.id='cost:'||j.request_id where ${range} group by feature order by total desc`),
    run(
      sql`select case when type='REFUND' and amount>0 then 'RESTORE' else type end as type,count(*) total,count(distinct user_id) users,sum(amount) amount from credit_transaction where ${range} group by 1 order by total desc`
    ),
    run(
      sql`select label,to_char(occurred_at at time zone 'Asia/Shanghai','MM-DD HH24:MI') as at from (${events}) e where kind='alert' order by occurred_at desc limit 10`
    ),
    run(
      sql`select price_id,count(*) seats from payment where paid and type='subscription' and status='active' and not coalesce(cancel_at_period_end,false) and period_end>now() at time zone 'UTC' group by price_id`
    ),
    tab !== '用户'
      ? []
      : run(sql`with cohort as (select id,created_at from "user" where ${range})
select n,count(*) eligible,count(*) filter(where exists(select 1 from (${jobs}) j where user_id=cohort.id and (j.created_at+interval '8 hours')::date=(cohort.created_at+interval '8 hours')::date+n)) retained,
count(*) filter(where exists(select 1 from operating_event p where kind='paid' and amount>0 and actor=cohort.id and occurred_at>=cohort.created_at at time zone 'UTC' and occurred_at<(cohort.created_at+make_interval(days=>n)) at time zone 'UTC')) converted
from cohort cross join (values (1),(7),(30)) days(n) where (cohort.created_at+interval '8 hours')::date+n<(now() at time zone 'Asia/Shanghai')::date group by n order by n`),
    tab !== '用户'
      ? []
      : run(sql`with first_visit as (
 select visitor,min(occurred_at) started from operating_event where kind='visit' group by visitor having min(occurred_at)>=${since} and min(occurred_at)<${until}),
 accounts as (select distinct actor,visitor from operating_event where kind='visit' and actor is not null),
 first_paid as (select actor,min(occurred_at) paid from operating_event where kind='paid' and amount>0 group by actor)
 select n,count(distinct f.visitor) eligible,
 count(distinct f.visitor) filter(where u.created_at at time zone 'UTC'>=started and u.created_at at time zone 'UTC'<started+make_interval(days=>n)) registered,
 count(distinct f.visitor) filter(where paid>=started and paid<started+make_interval(days=>n)) converted
 from first_visit f cross join (values (1),(7),(30)) d(n) left join accounts a using(visitor) left join "user" u on u.id=a.actor left join first_paid p on p.actor=a.actor
 where started+make_interval(days=>n)<=now() group by n order by n`),
  ]);
  return {
    period,
    days,
    traffic,
    accounts: accounts[0],
    income,
    features,
    credits,
    alerts,
    plans,
    cohorts,
    visitors,
  };
}
