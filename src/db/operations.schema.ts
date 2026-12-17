import { index, pgTable, text, timestamp, jsonb, integer } from 'drizzle-orm/pg-core';

// 仅供经营统计与通知去重，不参与支付或积分决策。
export const operatingEvent = pgTable('operating_event',{
 id:text('id').primaryKey(),
 kind:text('kind').notNull(),
 actor:text('actor'),
 visitor:text('visitor'),
 label:text('label'),
 currency:text('currency'),
 amount:integer('amount'),
 detail:jsonb('detail').notNull().default({}),
 occurredAt:timestamp('occurred_at',{withTimezone:true}).notNull().defaultNow(),
},t=>[
 index('operating_event_kind_time').on(t.kind,t.occurredAt),
 index('operating_event_actor_time').on(t.actor,t.occurredAt),
 index('operating_event_visitor_time').on(t.visitor,t.occurredAt)
]);
