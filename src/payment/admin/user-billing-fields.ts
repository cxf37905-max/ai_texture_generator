import 'server-only';

import { creditTransaction, payment, user } from '@/db/schema';
import { sql } from 'drizzle-orm';

// 明确指向外层用户，避免查询工具把子查询里的 id 当成订单或积分 id。
const outerUserId = sql`${user}.${sql.identifier('id')}`;

// 有效订阅优先，未付款的新结账不能盖住仍在使用中的订阅。
export const userSubscriptionStatus = sql<string>`coalesce((
  select case
    when ${payment.status} in ('active', 'trialing')
      and ${payment.periodEnd} is null then 'incomplete'
    when ${payment.status} in ('active', 'trialing')
      and ${payment.periodEnd} <= current_timestamp then 'expired'
    when ${payment.status} in ('active', 'trialing')
      and ${payment.cancelAtPeriodEnd} = true then 'canceling'
    else ${payment.status}
  end
  from ${payment}
  where ${payment.userId} = ${outerUserId} and ${payment.type} = 'subscription'
  order by
    (${payment.paid} and ${payment.status} in ('active', 'trialing')
      and ${payment.periodEnd} is not null
      and ${payment.periodEnd} > current_timestamp) desc,
    (${payment.status} not in ('incomplete', 'incomplete_expired', 'failed', 'processing')) desc,
    ${payment.paid} desc, ${payment.createdAt} desc, ${payment.id} desc
  limit 1
), 'none')`;

// 按积分流水计算，尚未执行过期清理的积分也不能算作有效积分。
export const userAvailableCredits = sql<number>`coalesce((
  select sum(${creditTransaction.remainingAmount})
  from ${creditTransaction}
  where ${creditTransaction.userId} = ${outerUserId}
    and ${creditTransaction.amount} > 0
    and ${creditTransaction.remainingAmount} > 0
    and (${creditTransaction.expirationDate} is null
      or ${creditTransaction.expirationDate} > current_timestamp)
), 0)`.mapWith(Number);
