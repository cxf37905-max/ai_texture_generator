import { sql } from 'drizzle-orm';
import { index, integer, jsonb, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';
import { user } from './auth.schema';

export const paymentRefundRequest = pgTable('payment_refund_request', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => user.id),
  adminUserId: text('admin_user_id').notNull().references(() => user.id),
  paymentId: text('payment_id').notNull(),
  mode: text('mode').notNull().$type<'full' | 'remaining'>(),
  amount: integer('amount').notNull(),
  currency: text('currency').notNull(),
  reclaimByGrant: jsonb('reclaim_by_grant').notNull().$type<Record<string, number>>(),
  status: text('status').notNull().$type<'submitting' | 'pending' | 'review' | 'succeeded' | 'failed' | 'unknown'>(),
  refundId: text('refund_id'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
}, (table) => ({
  paymentIdx: index('payment_refund_request_payment_idx').on(table.paymentId),
  userIdx: index('payment_refund_request_user_idx').on(table.userId),
  refundIdx: uniqueIndex('payment_refund_request_refund_idx').on(table.refundId),
  activePaymentIdx: uniqueIndex('payment_refund_request_active_payment_idx')
    .on(table.paymentId)
    .where(sql`${table.status} in ('submitting', 'pending', 'review', 'unknown')`),
}));
