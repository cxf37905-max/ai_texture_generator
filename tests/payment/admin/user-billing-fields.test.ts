import { drizzle } from 'drizzle-orm/pg-proxy';
import { describe, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));

import { user } from '@/db/schema';
import {
  userAvailableCredits,
  userSubscriptionStatus,
} from '@/payment/admin/user-billing-fields';

describe('用户列表的积分和订阅查询', () => {
  it('积分和订阅按外层用户关联，不能误读为订单或积分记录的 id', () => {
    const db = drizzle(async () => ({ rows: [] }));
    const query = db
      .select({
        id: user.id,
        status: userSubscriptionStatus,
        credits: userAvailableCredits,
      })
      .from(user)
      .toSQL().sql;
    expect(query.match(/"user_id" = "user"\."id"/g)).toHaveLength(2);
    expect(query).not.toContain('"user_id" = "id"');
    expect(query).toContain('"expiration_date" > current_timestamp');
  });
});
