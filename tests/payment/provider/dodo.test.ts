// biome-ignore-all lint/suspicious/noThenProperty: 模拟 Drizzle 可以 await 的查询对象。
import { createHmac } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// 用内存数据库模拟事务回滚，运行真实积分逻辑；只替换外部支付 API 和数据库驱动。
const fixtures = vi.hoisted(() => {
  type Row = Record<string, any>;
  type Predicate = (row: Row) => boolean;
  const tables = Object.fromEntries(
    [
      'payment',
      'creditTransaction',
      'userCredit',
      'paymentRefundRequest',
      'user',
    ].map((name) => [
      name,
      new Proxy(
        { name },
        { get: (target, key) => (key === 'name' ? target.name : String(key)) }
      ),
    ])
  );
  const state: Record<string, Row[]> = {
    payment: [],
    creditTransaction: [],
    userCredit: [],
    paymentRefundRequest: [],
    user: [],
  };
  const evaluate = (expression: any, row: Row): any => {
    if (!expression || typeof expression !== 'object') return expression;
    if (expression instanceof Date) return expression;
    const values = expression.values.map((value: any) =>
      typeof value === 'string' && value in row ? row[value] : value
    );
    const text = expression.strings.join('?');
    if (text.includes('EXTRACT(MONTH'))
      return new Date(values[0]).getMonth() + 1 === values[1];
    if (text.includes('EXTRACT(YEAR'))
      return new Date(values[0]).getFullYear() === values[1];
    if (text.includes(' > 0')) return values[0] > 0;
    if (text.includes(' <> ')) return values[0] !== values[1];
    if (text.includes(' + ')) return values[0] + values[1];
    if (text === 'false') return false;
    throw new Error(`测试尚未模拟 SQL：${text}`);
  };
  let failPaymentUpdate = false;
  const db: any = {
    execute: vi.fn(async () => undefined),
    transaction: vi.fn(async (callback: any) => {
      const snapshot = structuredClone(state);
      try {
        return await callback(db);
      } catch (error) {
        for (const name of Object.keys(state)) state[name] = snapshot[name];
        throw error;
      }
    }),
    select: (projection?: Row) => {
      let table: any;
      let predicate: Predicate = () => true;
      let count = Number.POSITIVE_INFINITY;
      let joinedUsers = false;
      let joinedPayments: Row[] | undefined;
      let distinct = false;
      const result = () => {
        let rows = state[table.name];
        if (joinedUsers)
          rows = rows.flatMap((record) => {
            const owner = state.user.find((user) => user.id === record.userId);
            return owner ? [{ ...owner, ...record }] : [];
          });
        if (joinedPayments)
          rows = rows.map((owner) => ({
            ...joinedPayments?.find((record) => record.userId === owner.id),
            ...owner,
          }));
        const selected = rows
          .filter(predicate)
          .slice(0, count)
          .map((row) =>
            projection
              ? Object.fromEntries(
                  Object.entries(projection).map(([key, field]) => [
                    key,
                    field === 'row_number' ? 1 : row[field],
                  ])
                )
              : { ...row }
          );
        return distinct
          ? [
              ...new Map(
                selected.map((row) => [JSON.stringify(row), row])
              ).values(),
            ]
          : selected;
      };
      const query: any = {
        from: (value: any) => {
          table = value;
          return query;
        },
        where: (value: Predicate) => {
          predicate = value;
          return query;
        },
        orderBy: () => query,
        innerJoin: () => {
          joinedUsers = true;
          return query;
        },
        leftJoin: (subquery: { rows: Row[] }) => {
          joinedPayments = subquery.rows;
          return query;
        },
        as: () => {
          const latestByUser = new Map<string, Row>();
          for (const row of result().sort(
            (first, second) =>
              second.createdAt.getTime() - first.createdAt.getTime()
          ))
            if (!latestByUser.has(row.userId))
              latestByUser.set(row.userId, row);
          return new Proxy(
            { rows: [...latestByUser.values()] },
            {
              get: (target, key) =>
                key === 'rows' ? target.rows : String(key),
            }
          );
        },
        distinct: () => {
          distinct = true;
          return query;
        },
        limit: (value: number) => {
          count = value;
          return query;
        },
        then: (resolve: any, reject: any) =>
          Promise.resolve(result()).then(resolve, reject),
      };
      return query;
    },
    selectDistinct: (projection?: Row) => db.select(projection).distinct(),
    insert: (table: any) => ({
      values: (row: Row | Row[]) => {
        let conflict: string | undefined;
        let executed = false;
        let inserted: Row[] = [];
        const run = () => {
          if (executed) return inserted;
          executed = true;
          const conflictField = conflict;
          const rows = Array.isArray(row) ? row : [row];
          inserted = rows
            .filter(
              (candidate) =>
                !conflictField ||
                !state[table.name].some(
                  (existing) =>
                    existing[conflictField] === candidate[conflictField]
                )
            )
            .map((candidate) => ({
              createdAt: new Date(),
              updatedAt: new Date(),
              ...candidate,
            }));
          state[table.name].push(...inserted);
          return inserted;
        };
        const query: any = {
          onConflictDoNothing: ({ target }: any) => {
            conflict = target;
            return query;
          },
          returning: () => Promise.resolve(run()),
          then: (resolve: any, reject: any) =>
            Promise.resolve(run()).then(resolve, reject),
        };
        return query;
      },
    }),
    update: (table: any) => ({
      set: (patch: Row) => ({
        where: (predicate: Predicate) => {
          let executed = false;
          let changed: Row[] = [];
          const run = () => {
            if (executed) return changed;
            if (failPaymentUpdate && table.name === 'payment')
              throw new Error('模拟付款状态写入失败');
            executed = true;
            changed = state[table.name].filter(predicate);
            for (const row of changed)
              for (const [key, value] of Object.entries(patch))
                row[key] = evaluate(value, row);
            return changed;
          };
          return {
            returning: () => Promise.resolve(run()),
            then: (resolve: any, reject: any) =>
              Promise.resolve(run()).then(resolve, reject),
          };
        },
      }),
    }),
  };
  const prices: Row[] = [
    {
      priceId: 'PROD_month',
      type: 'subscription',
      interval: 'month',
      amount: 990,
      currency: 'USD',
    },
    {
      priceId: 'PROD_year',
      type: 'subscription',
      interval: 'year',
      amount: 9900,
      currency: 'USD',
    },
    {
      priceId: 'PROD_lifetime',
      type: 'one_time',
      amount: 19900,
      currency: 'USD',
    },
  ];
  const plans: Row[] = [
    {
      id: 'pro',
      isFree: false,
      isLifetime: false,
      prices: prices.slice(0, 2),
      credits: { enable: true, amount: 1000, expireDays: 30 },
    },
    {
      id: 'lifetime',
      isFree: false,
      isLifetime: true,
      prices: prices.slice(2),
      credits: { enable: true, amount: 1000, expireDays: 30 },
    },
  ];
  const pack: Row = {
    id: 'basic',
    amount: 100,
    price: { priceId: 'PROD_basic', amount: 990, currency: 'USD' },
    expireDays: 30,
  };
  const config = {
    payment: { provider: 'dodo' },
    price: {
      get plans() {
        return Object.fromEntries(plans.map((plan) => [plan.id, plan]));
      },
    },
    credits: {
      enableCredits: true,
      registerGiftCredits: { enable: true, amount: 50 },
      packages: { basic: pack },
    },
  };
  const retrievePayment = vi.fn();
  const listPayments = vi.fn();
  const retrieveSubscription = vi.fn();
  const retrieveRefund = vi.fn();
  const retrieveProduct = vi.fn();
  const portal = vi.fn();
  const sdkOptions: any[] = [];
  const webhookKey = `whsec_${Buffer.from('仅用于 Dodo 自动化测试的签名密钥').toString('base64')}`;
  const createSession = vi.fn();
  const cancelSubscription = vi.fn();
  const notify = vi.fn();
  return {
    tables,
    state,
    evaluate,
    db,
    prices,
    plans,
    pack,
    config,
    retrievePayment,
    listPayments,
    retrieveSubscription,
    retrieveRefund,
    retrieveProduct,
    portal,
    sdkOptions,
    webhookKey,
    createSession,
    cancelSubscription,
    notify,
    actualPlanLookup: false,
    priceBindings: new Map<string, { provider: string; key: string }>(),
    setFailPaymentUpdate: (value: boolean) => {
      failPaymentUpdate = value;
    },
  };
});

vi.mock('server-only', () => ({}));
vi.mock('@/db/schema', () => fixtures.tables);
vi.mock('@/db', () => ({ getDb: async () => fixtures.db }));
vi.mock('@/lib/safe-action', () => ({
  userActionClient: {
    inputSchema: () => ({ action: (callback: unknown) => callback }),
  },
}));
vi.mock('next-intl/server', () => ({ getLocale: async () => 'en' }));
vi.mock('@/lib/urls', () => ({
  getUrlWithLocale: (route: string) => `https://example.com${route}`,
}));
vi.mock('drizzle-orm', () => ({
  eq: (field: string, value: any) => (row: any) => row[field] === value,
  and:
    (...conditions: any[]) =>
    (row: any) =>
      conditions.every((condition) =>
        typeof condition === 'function'
          ? condition(row)
          : fixtures.evaluate(condition, row)
      ),
  or:
    (...conditions: any[]) =>
    (row: any) =>
      conditions.some((condition) =>
        typeof condition === 'function'
          ? condition(row)
          : fixtures.evaluate(condition, row)
      ),
  isNull: (field: string) => (row: any) => row[field] == null,
  inArray: (field: string, values: any[]) => (row: any) =>
    values.includes(row[field]),
  lte: (field: string, value: any) => (row: any) => row[field] <= value,
  gt: (field: string, value: any) => (row: any) => row[field] > value,
  lt: (field: string, value: any) => (row: any) => row[field] < value,
  not: (condition: any) => (row: any) => !condition(row),
  asc: vi.fn(),
  desc: vi.fn(),
  sql: (strings: TemplateStringsArray, ...values: any[]) => ({
    strings: [...strings],
    values,
    as: () => 'row_number',
  }),
}));
vi.mock('@/config/website', () => ({
  websiteConfig: fixtures.config,
  findPaymentPriceKey: (id: string) => {
    const binding = fixtures.priceBindings.get(id);
    if (binding) return binding;
    const key = (
      {
        PROD_month: 'proMonthly',
        PROD_year: 'proYearly',
        PROD_studio: 'studioMonthly',
        PROD_lifetime: 'lifetime',
        PROD_basic: 'creditsBasic',
      } as Record<string, string>
    )[id];
    return key ? { provider: 'dodo', key } : null;
  },
}));
vi.mock('@/lib/price-plan', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/lib/price-plan')>();
  return {
    findPlanByPlanId: (id: string) =>
      fixtures.plans.find((plan) => plan.id === id),
    findPlanByPriceId: (id: string) =>
      fixtures.actualPlanLookup
        ? original.findPlanByPriceId(id)
        : fixtures.plans.find((plan) =>
            plan.prices.some((price: any) => price.priceId === id)
          ),
    findConfiguredPriceById: (id: string) =>
      fixtures.actualPlanLookup
        ? original.findConfiguredPriceById(id)
        : fixtures.prices.find((price) => price.priceId === id),
    getAllPricePlans: () => fixtures.plans,
  };
});
vi.mock('@/notification', () => ({ sendPaymentNotification: fixtures.notify }));

vi.mock('dodopayments', async (importOriginal) => {
  const actual = await importOriginal<typeof import('dodopayments')>();
  return {
    default: class {
      products = { retrieve: fixtures.retrieveProduct };
      checkoutSessions = { create: fixtures.createSession };
      payments = {
        retrieve: fixtures.retrievePayment,
        list: fixtures.listPayments,
      };
      subscriptions = {
        retrieve: fixtures.retrieveSubscription,
        update: fixtures.cancelSubscription,
      };
      refunds = { retrieve: fixtures.retrieveRefund };
      customers = { customerPortal: { create: fixtures.portal } };
      webhooks;
      constructor(options: any) {
        fixtures.sdkOptions.push(options);
        // 只模拟远端 API，验签实际调用官方 SDK。
        this.webhooks = new actual.default(options).webhooks;
      }
    },
  };
});

import { DodoProvider } from '@/payment/provider/dodo';
import {
  createCustomerPortal,
  getPaymentProvider,
  handleWebhookEvent,
} from '@/payment';
import { POST } from '@/app/api/webhooks/dodo/route';
import {
  addCredits,
  addSubscriptionCredits,
  canAddCreditsByType,
  consumeCredits,
  processExpiredCreditsForUsers,
  settlePaymentRefund,
} from '@/credits/credits';
import {
  batchAddYearlyUsersMonthlyCredits,
  distributeCreditsToAllUsers,
} from '@/credits/distribute';
import { getYearlyCreditPeriods } from '@/credits/yearly-credit-periods';
import {
  chargeGenerationCredits,
  settleGenerationCredits,
} from '@/credits/generation-credits';
import {
  refundFailedGeneration,
  reverseCreditConsumption,
} from '@/credits/consumption-reversal';
import {
  consumedCreditRefundAmount,
  subscriptionPurchasedCredits,
  summarizeOrderCredits,
} from '@/credits/order-credits';
import { getCurrentPlanAction } from '@/actions/get-current-plan';
import { checkPremiumAccess } from '@/lib/premium-access';
import { createPortalAction } from '@/actions/create-customer-portal-session';

type Row = Record<string, any>;

function seed(scene = 'subscription'): Row {
  const record = {
    id: 'sync-1',
    paymentSyncId: 'sync-1',
    userId: 'user-1',
    customerId: 'dodo:user-1',
    priceId:
      scene === 'credit'
        ? 'PROD_basic'
        : scene === 'lifetime'
          ? 'PROD_lifetime'
          : 'PROD_month',
    type: scene === 'subscription' ? 'subscription' : 'one_time',
    scene,
    interval: scene === 'subscription' ? 'month' : null,
    status: 'incomplete',
    paid: false,
    sessionId: 'SESSION_1',
    subscriptionId: null,
    invoiceId: null,
    webhookProcessedAt: null,
    cancelAtPeriodEnd: false,
    createdAt: new Date('2026-04-01'),
  };
  fixtures.state.payment.push(record);
  return record;
}

function paymentReceipt(scene = 'subscription'): Row {
  return {
    payment_id: 'pay_1',
    status: 'succeeded',
    business_id: 'bus_1',
    currency: 'USD',
    total_amount: scene === 'lifetime' ? 19900 : 990,
    created_at: '2026-04-01T12:00:00Z',
    checkout_session_id: 'SESSION_1',
    customer: { customer_id: 'cus_1', email: 'buyer@example.com' },
    metadata: {
      userId: 'user-1',
      paymentSyncId: 'sync-1',
      priceId:
        scene === 'credit'
          ? 'PROD_basic'
          : scene === 'lifetime'
            ? 'PROD_lifetime'
            : 'PROD_month',
    },
    subscription_id: scene === 'subscription' ? 'sub_1' : null,
    is_multi_subscription: false,
    is_update_payment_method: false,
    product_cart:
      scene === 'subscription'
        ? null
        : [
            {
              product_id: scene === 'credit' ? 'PROD_basic' : 'PROD_lifetime',
              quantity: 1,
            },
          ],
    refunds: [],
    refund_status: null,
  };
}

function subscriptionRecord(): Row {
  return {
    subscription_id: 'sub_1',
    status: 'active',
    product_id: 'PROD_month',
    currency: 'USD',
    quantity: 1,
    on_demand: false,
    payment_frequency_count: 1,
    payment_frequency_interval: 'Month',
    previous_billing_date: '2026-04-01T12:00:00Z',
    next_billing_date: '2026-05-01T12:00:00Z',
    created_at: '2026-04-01T12:00:00Z',
    cancel_at_next_billing_date: false,
    trial_period_days: 0,
    customer: { customer_id: 'cus_1', email: 'buyer@example.com' },
    metadata: {
      userId: 'user-1',
      paymentSyncId: 'sync-1',
      priceId: 'PROD_month',
    },
  };
}

function remote(receipt: Row, subscription?: Row) {
  const receipts: Row[] = [receipt];
  fixtures.retrievePayment.mockImplementation(async (id: string) => {
    const found = receipts.find((item) => item.payment_id === id);
    if (!found) throw new Error(`找不到模拟付款：${id}`);
    return structuredClone(found);
  });
  fixtures.listPayments.mockImplementation((query: Row) => ({
    async *[Symbol.asyncIterator]() {
      for (const item of receipts.filter(
        (item) =>
          item.subscription_id === query.subscription_id &&
          item.status === query.status
      ))
        yield structuredClone(item);
    },
  }));
  fixtures.retrieveSubscription.mockImplementation(async () =>
    structuredClone(subscription)
  );
  fixtures.cancelSubscription.mockImplementation(
    async (id: string, patch: Row) => {
      if (!subscription || subscription.subscription_id !== id)
        throw new Error('模拟订阅不符');
      Object.assign(subscription, patch);
      return structuredClone(subscription);
    }
  );
  fixtures.retrieveRefund.mockImplementation(async (id: string) =>
    structuredClone(
      receipts
        .flatMap((item) => item.refunds)
        .find((item) => item.refund_id === id)
    )
  );
  return receipts;
}

function event(type = 'payment.succeeded', ids: Row = {}) {
  return {
    business_id: 'bus_1',
    timestamp: new Date().toISOString(),
    type,
    data: { payment_id: 'pay_1', subscription_id: 'sub_1', ...ids },
  };
}

function signed(payload: string) {
  const id = 'delivery-1';
  const timestamp = String(Math.floor(Date.now() / 1000));
  const digest = createHmac(
    'sha256',
    Buffer.from(fixtures.webhookKey.slice(6), 'base64')
  )
    .update(`${id}.${timestamp}.${payload}`)
    .digest('base64');
  return new Headers({
    'webhook-id': id,
    'webhook-timestamp': timestamp,
    'webhook-signature': `v1,${digest}`,
  });
}

async function deliver(provider: DodoProvider, notification = event()) {
  const payload = JSON.stringify(notification);
  const headers = signed(payload);
  return provider.handleWebhookEvent(
    payload,
    headers.get('webhook-signature')!,
    headers
  );
}

function refund(receipt: Row, amount = receipt.total_amount, id = 'ref_1') {
  const row = {
    refund_id: id,
    payment_id: receipt.payment_id,
    business_id: 'bus_1',
    amount,
    currency: receipt.currency,
    status: 'succeeded',
    created_at: new Date().toISOString(),
    is_partial: amount < receipt.total_amount,
  };
  receipt.refunds.push(row);
  const total = receipt.refunds
    .filter((item: Row) => item.status === 'succeeded')
    .reduce((sum: number, item: Row) => sum + item.amount, 0);
  receipt.refund_status = total >= receipt.total_amount ? 'full' : 'partial';
  return event('refund.succeeded', {
    refund_id: id,
    payment_id: receipt.payment_id,
    subscription_id: receipt.subscription_id ?? undefined,
  });
}

const balance = () => fixtures.state.userCredit[0]?.currentCredits ?? 0;
const current = () => fixtures.state.payment[0];
const grants = () =>
  fixtures.state.creditTransaction.filter((row) => row.amount > 0);
const refunds = () =>
  fixtures.state.creditTransaction.filter((row) => row.type === 'REFUND');
const checkoutParams = () => ({
  planId: 'pro',
  priceId: 'PROD_month',
  customerEmail: 'buyer@example.com',
  successUrl:
    'https://example.com/settings/billing?payment=syncing&syncId=sync-1',
  cancelUrl: 'https://example.com/pricing',
  metadata: { userId: 'user-1', paymentSyncId: 'sync-1', userName: '测试用户' },
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-04-02T15:00:00Z'));
  vi.stubEnv('DODO_PAYMENTS_API_KEY', '仅用于模拟 API 的测试值');
  vi.stubEnv('DODO_PAYMENTS_WEBHOOK_KEY', fixtures.webhookKey);
  vi.stubEnv('DODO_DEBUG', 'true');
  fixtures.sdkOptions.length = 0;
  for (const name of Object.keys(fixtures.state)) fixtures.state[name] = [];
  fixtures.config.credits.enableCredits = true;
  fixtures.config.payment.provider = 'dodo';
  fixtures.actualPlanLookup = false;
  fixtures.priceBindings.clear();
  fixtures.pack.amount = 100;
  delete fixtures.pack.disabled;
  fixtures.setFailPaymentUpdate(false);
  fixtures.prices.splice(3);
  fixtures.plans.splice(2);
  fixtures.plans[0].prices = fixtures.prices.slice(0, 2);
  for (const plan of fixtures.plans) {
    plan.credits.enable = true;
    plan.credits.amount = 1000;
    delete plan.disabled;
  }
  for (const price of fixtures.prices) {
    delete price.disabled;
    delete price.trialPeriodDays;
  }
  fixtures.notify.mockResolvedValue(undefined);
  fixtures.portal.mockResolvedValue({
    link: 'https://test.dodopayments.com/portal/session',
  });
  fixtures.createSession.mockResolvedValue({
    session_id: 'SESSION_1',
    checkout_url: 'https://test.checkout.dodopayments.com/session',
  });
  fixtures.retrieveProduct.mockResolvedValue({
    product_id: 'PROD_month',
    is_recurring: true,
    price: {
      type: 'recurring_price',
      currency: 'USD',
      price: 990,
      payment_frequency_count: 1,
      payment_frequency_interval: 'Month',
    },
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe('年付任务逐笔失败隔离', () => {
  async function seedYearlyRecipients() {
    const recipients = [1, 2, 3].map((number) => ({
      userId: `user-${number}`,
      priceId: 'PROD_year',
      paymentId: `pay_${number}`,
    }));
    for (const recipient of recipients) {
      Object.assign(seed(), {
        ...recipient,
        id: `sync-${recipient.userId}`,
        invoiceId: recipient.paymentId,
        paid: true,
        status: 'active',
        interval: 'year',
        periodEnd: new Date('2027-04-01T12:00:00Z'),
      });
      await addSubscriptionCredits(
        recipient.userId,
        recipient.priceId,
        new Date('2026-04-01T12:00:00Z'),
        recipient.paymentId
      );
    }
    vi.setSystemTime(new Date('2026-05-01T12:00:00Z'));
    return recipients;
  }

  function balances() {
    return fixtures.state.userCredit.map((row) => row.currentCredits);
  }

  it.each([
    ['缺失', null],
    ['损坏', 'yearly:SUBSCRIPTION_RENEWAL:user-2:pay_2:无效日期:1'],
  ])('首期记录%s时，只报告这一笔失败，其他付款正常发放且重跑不重复', async (_, key) => {
    const recipients = await seedYearlyRecipients();
    const firstGrant = grants().find((row) => row.userId === 'user-2')!;
    firstGrant.idempotencyKey = key;
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      for (let attempt = 0; attempt < 2; attempt++) {
        await expect(
          batchAddYearlyUsersMonthlyCredits(recipients)
        ).resolves.toEqual({ processedCount: 2, errorCount: 1 });
        expect(balances()).toEqual([2000, 1000, 2000]);
        expect(grants()).toHaveLength(5);
      }
      expect(errors).toHaveBeenCalledWith(
        '年付积分发放失败：用户 user-2，付款 pay_2，套餐 PROD_year',
        expect.objectContaining({
          message: expect.stringContaining('首期购买日期'),
        })
      );
    } finally {
      errors.mockRestore();
    }
  });

  it('流水已插入但余额写入失败时，只回滚这一笔；修复重跑后只补这笔当期积分', async () => {
    const recipients = await seedYearlyRecipients();
    const originalUpdate = fixtures.db.update;
    let failedAfterLedgerInsert = false;
    const update = vi
      .spyOn(fixtures.db, 'update')
      .mockImplementation((table: any) => {
        if (table !== fixtures.tables.userCredit) return originalUpdate(table);
        return {
          set: (patch: Row) => ({
            where: (predicate: (row: Row) => boolean) => {
              if (
                fixtures.state.userCredit.some(
                  (row) => row.userId === 'user-2' && predicate(row)
                )
              ) {
                failedAfterLedgerInsert = grants().some(
                  (row) =>
                    row.paymentId === 'pay_2' &&
                    row.idempotencyKey.endsWith(':2')
                );
                throw new Error('模拟年付余额写入失败');
              }
              return originalUpdate(table).set(patch).where(predicate);
            },
          }),
        };
      });
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await expect(
        batchAddYearlyUsersMonthlyCredits(recipients)
      ).resolves.toEqual({ processedCount: 2, errorCount: 1 });
      expect(failedAfterLedgerInsert).toBe(true);
      expect(balances()).toEqual([2000, 1000, 2000]);
      expect(grants().filter((row) => row.paymentId === 'pay_2')).toHaveLength(
        1
      );
      expect(grants()).toHaveLength(5);
      expect(errors).toHaveBeenCalledWith(
        '年付积分发放失败：用户 user-2，付款 pay_2，套餐 PROD_year',
        expect.objectContaining({ message: '模拟年付余额写入失败' })
      );
    } finally {
      update.mockRestore();
      errors.mockRestore();
    }
    await expect(
      batchAddYearlyUsersMonthlyCredits(recipients)
    ).resolves.toEqual({ processedCount: 3, errorCount: 0 });
    expect(balances()).toEqual([2000, 2000, 2000]);
    expect(grants()).toHaveLength(6);
  });
});

describe('多笔订阅逐笔发放与防重', () => {
  async function addPaidSubscription(
    paymentId: string,
    priceId: string,
    purchasedAt = '2026-04-01T12:00:00Z',
    userId = 'user-1'
  ) {
    vi.setSystemTime(new Date(purchasedAt));
    if (!fixtures.state.user.some((owner) => owner.id === userId))
      fixtures.state.user.push({ id: userId, banned: false });
    const record = Object.assign(seed(), {
      id: `sync-${paymentId}`,
      userId,
      priceId,
      invoiceId: paymentId,
      paid: true,
      status: 'active',
      createdAt: new Date(purchasedAt),
      periodEnd: new Date('2027-04-01T12:00:00Z'),
    });
    await addSubscriptionCredits(
      userId,
      priceId,
      new Date(purchasedAt),
      paymentId
    );
    return record;
  }

  function configureCurrentPlans() {
    for (const [id, amount, credits] of [
      ['starter', 990, 200],
      ['creator', 1990, 500],
      ['studio', 3990, 1200],
    ] as const) {
      const prices = ['month', 'year'].map((interval) => ({
        ...fixtures.prices[0],
        priceId: `${id}_${interval}`,
        interval,
        amount: interval === 'month' ? amount : amount * 12,
      }));
      fixtures.prices.push(...prices);
      fixtures.plans.push({
        id,
        prices,
        isFree: false,
        isLifetime: false,
        credits: { enable: true, amount: credits, expireDays: 30 },
      });
    }
  }

  const paymentProviders = ['dodo', 'stripe', 'creem', 'paypal', 'waffo'];
  function selectMappedProvider(provider: string) {
    fixtures.actualPlanLookup = true;
    fixtures.config.payment.provider = provider;
    for (const [id, credits] of [
      ['starter', 200],
      ['creator', 500],
      ['studio', 1200],
    ] as const) {
      let plan = fixtures.plans.find((plan) => plan.id === id);
      if (!plan) {
        plan = {
          id,
          isFree: false,
          isLifetime: false,
          credits: { enable: true, amount: credits, expireDays: 30 },
          prices: [],
        };
        fixtures.plans.push(plan);
      }
      plan.prices = ['month', 'year'].map((interval) => ({
        priceId: `${provider}_${id}_${interval}`,
        type: 'subscription',
        interval,
        amount: 990,
        currency: 'USD',
      }));
      for (const original of paymentProviders)
        for (const interval of ['month', 'year'])
          fixtures.priceBindings.set(`${original}_${id}_${interval}`, {
            provider: original,
            key: `${id}${interval === 'year' ? 'Yearly' : 'Monthly'}`,
          });
    }
  }

  const providerSwitches = paymentProviders.flatMap((original) =>
    paymentProviders.map((selected) => ({ original, selected }))
  );
  it.each(
    providerSwitches
  )('$original → $selected：真实套餐解析与积分逻辑共同处理新旧月付、年付和重复回调', async ({
    original,
    selected,
  }) => {
    selectMappedProvider(original);
    await addPaidSubscription('old_year', `${original}_starter_year`);
    await addPaidSubscription('old_month', `${original}_creator_month`);
    selectMappedProvider(selected);
    await addPaidSubscription(
      'new_year',
      `${selected}_creator_year`,
      '2026-04-15T12:00:00Z'
    );
    await addPaidSubscription(
      'new_month',
      `${selected}_studio_month`,
      '2026-04-15T12:00:00Z'
    );
    expect(balance()).toBe(200 + 500 + 500 + 1200);
    vi.setSystemTime(new Date('2026-05-01T12:00:00Z'));
    await distributeCreditsToAllUsers();
    await distributeCreditsToAllUsers();
    expect(
      grants().filter((grant) => grant.paymentId === 'old_year')
    ).toHaveLength(2);
    expect(
      grants().filter((grant) => grant.paymentId === 'new_year')
    ).toHaveLength(1);
    for (let attempt = 0; attempt < 3; attempt++) {
      await addSubscriptionCredits(
        'user-1',
        `${original}_creator_month`,
        new Date(),
        'old_month_renewal'
      );
      await addSubscriptionCredits(
        'user-1',
        `${selected}_studio_month`,
        new Date(),
        'new_month_renewal'
      );
      await addSubscriptionCredits(
        'user-1',
        `${original}_starter_year`,
        new Date('2026-04-01T12:00:00Z'),
        'old_year'
      );
    }
    expect(grants()).toHaveLength(7);
    vi.setSystemTime(new Date('2026-05-15T12:00:00Z'));
    await distributeCreditsToAllUsers();
    await distributeCreditsToAllUsers();
    expect(grants()).toHaveLength(8);
    expect(
      grants().filter((grant) => grant.paymentId === 'new_year')
    ).toHaveLength(2);
    expect(
      grants().find((grant) => grant.paymentId === 'old_month_renewal')?.amount
    ).toBe(500);
    expect(
      grants().find((grant) => grant.paymentId === 'new_month_renewal')?.amount
    ).toBe(1200);
    expect(new Set(grants().map((grant) => grant.idempotencyKey)).size).toBe(8);
  });

  it('年付产品配置丢失时明确统计失败，其他付款继续发放', async () => {
    const missing = await addPaidSubscription('pay_unknown', 'PROD_year');
    Object.assign(missing, { priceId: 'removed-product', interval: 'year' });
    await addPaidSubscription('pay_valid', 'PROD_year');
    vi.setSystemTime(new Date('2026-05-01T12:00:00Z'));
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await expect(distributeCreditsToAllUsers()).resolves.toMatchObject({
        processedCount: 1,
        errorCount: 1,
      });
      expect(errors).toHaveBeenCalledWith(
        '年付套餐识别失败：用户 user-1，付款 pay_unknown，价格 removed-product'
      );
      expect(
        grants().filter((grant) => grant.paymentId === 'pay_unknown')
      ).toHaveLength(1);
      expect(
        grants().filter((grant) => grant.paymentId === 'pay_valid')
      ).toHaveLength(2);
    } finally {
      errors.mockRestore();
    }
  });

  it('成功付款找不到订阅套餐时直接报错，不把漏发当成功；总开关关闭时保持不发', async () => {
    await expect(
      addSubscriptionCredits(
        'user-1',
        'removed-product',
        new Date(),
        'missing-order'
      )
    ).rejects.toThrow('找不到套餐');
    expect(grants()).toHaveLength(0);
    fixtures.config.credits.enableCredits = false;
    await addSubscriptionCredits(
      'user-1',
      'removed-product',
      new Date(),
      'missing-order'
    );
    expect(grants()).toHaveLength(0);
  });

  const priceIds = ['starter', 'creator', 'studio'].flatMap((plan) =>
    ['month', 'year'].map((interval) => `${plan}_${interval}`)
  );
  const combinations = priceIds.flatMap((first) =>
    priceIds.map((second) => [first, second])
  );

  it.each(
    combinations
  )('%s → %s：两笔付款分别发放，重复、并发和后续任务不串单', async (first, second) => {
    configureCurrentPlans();
    const purchases = [
      {
        userId: 'user-1',
        paymentId: 'pay_first',
        priceId: first,
        date: '2026-04-01T12:00:00Z',
      },
      {
        userId: 'user-1',
        paymentId: 'pay_second',
        priceId: second,
        date: '2026-04-15T12:00:00Z',
      },
    ];
    for (const purchase of purchases)
      await addPaidSubscription(
        purchase.paymentId,
        purchase.priceId,
        purchase.date
      );
    const expectedCredits = (priceId: string) =>
      fixtures.plans.find((plan) =>
        plan.prices.some((price: Row) => price.priceId === priceId)
      )!.credits.amount;
    expect(balance()).toBe(expectedCredits(first) + expectedCredits(second));
    await Promise.all(
      Array.from({ length: 20 }, (_, index) => {
        const purchase = purchases[index % 2];
        return addSubscriptionCredits(
          purchase.userId,
          purchase.priceId,
          new Date(purchase.date),
          purchase.paymentId
        );
      })
    );
    expect(grants()).toHaveLength(2);

    vi.setSystemTime(new Date('2026-05-15T12:00:00Z'));
    const yearly = purchases.filter((purchase) =>
      purchase.priceId.endsWith('_year')
    );
    await distributeCreditsToAllUsers();
    await distributeCreditsToAllUsers();
    await Promise.all(
      Array.from({ length: 10 }, () =>
        batchAddYearlyUsersMonthlyCredits(yearly)
      )
    );
    for (const purchase of purchases) {
      const ledger = grants().filter(
        (grant) => grant.paymentId === purchase.paymentId
      );
      expect(ledger).toHaveLength(purchase.priceId.endsWith('_year') ? 2 : 1);
      expect(
        ledger.every(
          (grant) => grant.amount === expectedCredits(purchase.priceId)
        )
      ).toBe(true);
      await addSubscriptionCredits(
        purchase.userId,
        purchase.priceId,
        new Date(purchase.date),
        purchase.paymentId
      );
    }
    expect(grants()).toHaveLength(2 + yearly.length);
    const beforeRenewal = balance();
    let renewalCredits = 0;
    for (const purchase of purchases.filter((purchase) =>
      purchase.priceId.endsWith('_month')
    )) {
      await addSubscriptionCredits(
        purchase.userId,
        purchase.priceId,
        new Date(),
        `renewal_${purchase.paymentId}`
      );
      await addSubscriptionCredits(
        purchase.userId,
        purchase.priceId,
        new Date(),
        `renewal_${purchase.paymentId}`
      );
      renewalCredits += expectedCredits(purchase.priceId);
    }
    await distributeCreditsToAllUsers();
    expect(balance()).toBe(beforeRenewal + renewalCredits);
    expect(grants()).toHaveLength(4);
    expect(new Set(grants().map((grant) => grant.idempotencyKey)).size).toBe(4);
    expect(balance()).toBe(
      grants().reduce((sum, grant) => sum + grant.remainingAmount, 0)
    );
  });

  it('同套餐两笔年付按各自购买日进入下一期，不提前、不互相覆盖', async () => {
    await addPaidSubscription('pay_first', 'PROD_year');
    await addPaidSubscription(
      'pay_second',
      'PROD_year',
      '2026-04-15T12:00:00Z'
    );
    vi.setSystemTime(new Date('2026-05-01T12:00:00Z'));
    await distributeCreditsToAllUsers();
    expect(
      grants().filter((grant) => grant.paymentId === 'pay_first')
    ).toHaveLength(2);
    expect(
      grants().filter((grant) => grant.paymentId === 'pay_second')
    ).toHaveLength(1);
    vi.setSystemTime(new Date('2026-05-15T12:00:00Z'));
    await distributeCreditsToAllUsers();
    expect(
      grants().filter((grant) => grant.paymentId === 'pay_first')
    ).toHaveLength(2);
    expect(
      grants().filter((grant) => grant.paymentId === 'pay_second')
    ).toHaveLength(2);
  });

  it('同一用户六种套餐同时持有，月付回调与三份年付任务分别防重', async () => {
    configureCurrentPlans();
    for (const priceId of priceIds)
      await addPaidSubscription(`pay_${priceId}`, priceId);
    expect(balance()).toBe((200 + 500 + 1200) * 2);
    vi.setSystemTime(new Date('2026-05-01T12:00:00Z'));
    await expect(distributeCreditsToAllUsers()).resolves.toMatchObject({
      usersCount: 1,
      processedCount: 3,
      errorCount: 0,
    });
    await distributeCreditsToAllUsers();
    expect(balance()).toBe((200 + 500 + 1200) * 3);
    expect(grants()).toHaveLength(9);
  });

  it('同一笔年付在输入中重复出现时只检查一次，其他付款仍分别发放', async () => {
    await addPaidSubscription('pay_first', 'PROD_year');
    await addPaidSubscription('pay_second', 'PROD_year');
    const recipients = ['pay_first', 'pay_second'].map((paymentId) => ({
      userId: 'user-1',
      priceId: 'PROD_year',
      paymentId,
    }));
    vi.setSystemTime(new Date('2026-05-01T12:00:00Z'));
    await expect(
      batchAddYearlyUsersMonthlyCredits([...recipients, ...recipients])
    ).resolves.toEqual({ processedCount: 2, errorCount: 0 });
    expect(grants()).toHaveLength(4);
    expect(balance()).toBe(4000);
  });

  it('同用户一笔年付缺少首期编号时，另一笔年付不受影响且失败如实统计', async () => {
    await addPaidSubscription('pay_bad', 'PROD_year');
    await addPaidSubscription('pay_good', 'PROD_year');
    grants().find((grant) => grant.paymentId === 'pay_bad')!.idempotencyKey =
      null;
    vi.setSystemTime(new Date('2026-05-01T12:00:00Z'));
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      await expect(distributeCreditsToAllUsers()).resolves.toMatchObject({
        processedCount: 1,
        errorCount: 1,
      });
      expect(
        grants().filter((grant) => grant.paymentId === 'pay_bad')
      ).toHaveLength(1);
      expect(
        grants().filter((grant) => grant.paymentId === 'pay_good')
      ).toHaveLength(2);
    } finally {
      errors.mockRestore();
    }
  });

  it.each([
    4950, 9900,
  ])('退款 %s 只停止原付款发放，另一笔年付和月付积分不被回收', async (refundedAmount) => {
    const refunded = await addPaidSubscription('pay_refund', 'PROD_year');
    await addPaidSubscription('pay_keep', 'PROD_year');
    await addPaidSubscription('pay_month', 'PROD_month');
    await settlePaymentRefund({
      provider: 'dodo',
      refundId: 'ref_yearly',
      record: refunded as Parameters<typeof settlePaymentRefund>[0]['record'],
      paymentId: 'pay_refund',
      originalAmount: 9900,
      refundedAmount,
      fullRefund: refundedAmount === 9900,
    });
    expect(balance()).toBe(2000);
    vi.setSystemTime(new Date('2026-05-01T12:00:00Z'));
    await distributeCreditsToAllUsers();
    expect(balance()).toBe(3000);
    expect(
      grants().filter((grant) => grant.paymentId === 'pay_refund')
    ).toHaveLength(1);
    expect(
      grants().filter((grant) => grant.paymentId === 'pay_keep')
    ).toHaveLength(2);
    expect(
      grants().filter((grant) => grant.paymentId === 'pay_month')
    ).toHaveLength(1);
  });

  it.each(
    priceIds.flatMap((refundedPriceId) =>
      [false, true].map((fullRefund) => ({ refundedPriceId, fullRefund }))
    )
  )('六种订阅同时存在时，退款 $refundedPriceId、全退=$fullRefund 不扣其他付款的积分', async ({
    refundedPriceId,
    fullRefund,
  }) => {
    configureCurrentPlans();
    const records = new Map<string, Row>();
    for (const priceId of priceIds)
      records.set(
        priceId,
        await addPaidSubscription(`pay_${priceId}`, priceId)
      );
    const price = fixtures.prices.find(
      (item) => item.priceId === refundedPriceId
    )!;
    const plan = fixtures.plans.find((item) =>
      item.prices.some(
        (itemPrice: Row) => itemPrice.priceId === refundedPriceId
      )
    )!;
    const before = balance();
    await settlePaymentRefund({
      provider: 'dodo',
      refundId: 'ref_selected',
      record: records.get(refundedPriceId) as Parameters<
        typeof settlePaymentRefund
      >[0]['record'],
      paymentId: `pay_${refundedPriceId}`,
      originalAmount: price.amount,
      refundedAmount: fullRefund ? price.amount : Math.floor(price.amount / 2),
      fullRefund,
    });
    expect(balance()).toBe(before - plan.credits.amount);
    for (const grant of grants())
      expect(grant.remainingAmount).toBe(
        grant.paymentId === `pay_${refundedPriceId}` ? 0 : grant.amount
      );
    vi.setSystemTime(new Date('2026-05-01T12:00:00Z'));
    await distributeCreditsToAllUsers();
    const yearlyCredits =
      200 +
      500 +
      1200 -
      (refundedPriceId.endsWith('_year') ? plan.credits.amount : 0);
    expect(balance()).toBe(before - plan.credits.amount + yearlyCredits);
    expect(
      grants().filter((grant) => grant.paymentId === `pay_${refundedPriceId}`)
    ).toHaveLength(1);
    const after = balance();
    await distributeCreditsToAllUsers();
    expect(balance()).toBe(after);
  });

  it('封禁用户不纳入新增的年付逐笔查询', async () => {
    await addPaidSubscription('pay_banned', 'PROD_year');
    fixtures.state.user[0].banned = true;
    vi.setSystemTime(new Date('2026-05-01T12:00:00Z'));
    await expect(distributeCreditsToAllUsers()).resolves.toMatchObject({
      usersCount: 0,
      processedCount: 0,
      errorCount: 0,
    });
    expect(grants()).toHaveLength(1);
  });

  it.each([
    false,
    true,
    null,
  ])('cancelAtPeriodEnd=%s 时，年付在账期结束前有效，到点停止，不修改付款历史', async (cancelAtPeriodEnd) => {
    const record = await addPaidSubscription('pay_ends', 'PROD_year');
    const end = new Date('2026-05-01T12:00:00Z');
    Object.assign(record, { cancelAtPeriodEnd, periodEnd: end });
    const recipients = [
      { userId: 'user-1', priceId: 'PROD_year', paymentId: 'pay_ends' },
    ];
    vi.setSystemTime(new Date(end.getTime() - 1));
    await distributeCreditsToAllUsers();
    expect(grants()).toHaveLength(1);
    vi.setSystemTime(end);
    await batchAddYearlyUsersMonthlyCredits(recipients);
    await distributeCreditsToAllUsers();
    expect(grants()).toHaveLength(1);
    vi.setSystemTime(new Date(end.getTime() + 1));
    await batchAddYearlyUsersMonthlyCredits(recipients);
    expect(grants()).toHaveLength(1);
    expect(record).toMatchObject({
      paid: true,
      status: 'active',
      cancelAtPeriodEnd,
    });
  });

  it('结束日期缺失的年付不进入发放，另一笔有效年付仍正常发放', async () => {
    const missing = await addPaidSubscription('pay_missing_end', 'PROD_year');
    Object.assign(missing, { periodEnd: null });
    await addPaidSubscription('pay_valid', 'PROD_year');
    vi.setSystemTime(new Date('2026-05-01T12:00:00Z'));
    const recipients = ['pay_missing_end', 'pay_valid'].map((paymentId) => ({
      userId: 'user-1',
      priceId: 'PROD_year',
      paymentId,
    }));
    await batchAddYearlyUsersMonthlyCredits(recipients);
    await distributeCreditsToAllUsers();
    expect(
      grants().filter((grant) => grant.paymentId === 'pay_missing_end')
    ).toHaveLength(1);
    expect(
      grants().filter((grant) => grant.paymentId === 'pay_valid')
    ).toHaveLength(2);
  });

  it('年付到期且失败通知未收到时不多发，新的成功付款才开启下一年', async () => {
    await addPaidSubscription('pay_old_year', 'PROD_year');
    vi.setSystemTime(new Date('2027-04-01T12:00:00Z'));
    await distributeCreditsToAllUsers();
    expect(
      grants().filter((grant) => grant.paymentId === 'pay_old_year')
    ).toHaveLength(1);
    expect(fixtures.state.payment[0]).toMatchObject({
      paid: true,
      status: 'active',
      cancelAtPeriodEnd: false,
    });
    const renewed = await addPaidSubscription(
      'pay_new_year',
      'PROD_year',
      '2027-04-03T12:00:00Z'
    );
    renewed.periodEnd = new Date('2028-04-03T12:00:00Z');
    await addSubscriptionCredits(
      'user-1',
      'PROD_year',
      new Date('2027-04-03T12:00:00Z'),
      'pay_new_year'
    );
    vi.setSystemTime(new Date('2027-05-03T12:00:00Z'));
    await distributeCreditsToAllUsers();
    await distributeCreditsToAllUsers();
    expect(
      grants().filter((grant) => grant.paymentId === 'pay_old_year')
    ).toHaveLength(1);
    expect(
      grants().filter((grant) => grant.paymentId === 'pay_new_year')
    ).toHaveLength(2);
  });

  it('同一用户101笔年付跨过任务分批边界后仍逐笔防重', async () => {
    for (let index = 0; index < 101; index++)
      await addPaidSubscription(`pay_${index}`, 'PROD_year');
    vi.setSystemTime(new Date('2026-05-01T12:00:00Z'));
    for (let attempt = 0; attempt < 2; attempt++) {
      await expect(distributeCreditsToAllUsers()).resolves.toMatchObject({
        usersCount: 1,
        processedCount: 101,
        errorCount: 0,
      });
      expect(grants()).toHaveLength(202);
      expect(balance()).toBe(202000);
    }
  });
});

describe('切换收款商后旧 Dodo 订阅的真实回调处理', () => {
  const openPortal = createPortalAction as unknown as (input: {
    parsedInput: { userId: string };
    ctx: { user: { id: string } };
  }) => Promise<{ success: boolean; data?: { url: string }; error?: string }>;

  it('新收款商为 Stripe 时，管理旧 Dodo 订阅仍使用原商客户编号和门户', async () => {
    fixtures.config.payment.provider = 'stripe';
    fixtures.state.user.push({ id: 'user-1', customerId: 'cus_new_stripe' });
    Object.assign(seed(), {
      paid: true,
      priceId: 'PROD_year',
      customerId: 'cus_old_dodo',
    });
    const result = await openPortal({
      parsedInput: { userId: 'untrusted-other-user' },
      ctx: { user: { id: 'user-1' } },
    });
    expect(result.success).toBe(true);
    expect(result.data?.url).toContain('dodopayments.com');
    expect(fixtures.portal).toHaveBeenCalledWith(
      'cus_old_dodo',
      expect.any(Object)
    );
  });

  it('无法识别旧订阅来源时明确报错，不把旧客户编号送到当前新收款商', async () => {
    fixtures.config.payment.provider = 'stripe';
    fixtures.state.user.push({ id: 'user-1', customerId: 'cus_new_stripe' });
    Object.assign(seed(), {
      paid: true,
      priceId: 'removed-product',
      customerId: 'cus_old_dodo',
    });
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const result = await openPortal({
        parsedInput: { userId: 'user-1' },
        ctx: { user: { id: 'user-1' } },
      });
      expect(result).toMatchObject({
        success: false,
        error: '无法识别原订阅支付商：removed-product',
      });
      expect(fixtures.portal).not.toHaveBeenCalled();
    } finally {
      errors.mockRestore();
    }
  });

  it.each([
    'stripe',
    'creem',
    'paypal',
    'waffo',
    'dodo',
  ])('新收款为 %s 时，旧 Dodo 取消、撤销取消、续费和退款仍正确处理', async (selected) => {
    seed().priceId = 'PROD_year';
    const receipt = paymentReceipt();
    receipt.total_amount = 9900;
    const subscription = subscriptionRecord();
    Object.assign(subscription, {
      product_id: 'PROD_year',
      payment_frequency_interval: 'Year',
      next_billing_date: '2027-04-01T12:00:00Z',
    });
    remote(receipt, subscription);
    const provider = new DodoProvider();
    await deliver(provider);
    fixtures.actualPlanLookup = true;
    fixtures.config.payment.provider = selected;
    fixtures.plans[0].prices = fixtures.plans[0].prices.map((price: Row) => ({
      ...price,
      priceId: `${selected}_pro_${price.interval}`,
    }));
    subscription.cancel_at_next_billing_date = true;
    await deliver(provider, event('subscription.updated'));
    expect(current()).toMatchObject({
      status: 'active',
      paid: true,
      cancelAtPeriodEnd: true,
      priceId: 'PROD_year',
    });
    vi.setSystemTime(new Date('2026-05-01T12:00:00Z'));
    await batchAddYearlyUsersMonthlyCredits([
      { userId: 'user-1', priceId: 'PROD_year', paymentId: 'pay_1' },
    ]);
    expect(grants()).toHaveLength(2);
    subscription.cancel_at_next_billing_date = false;
    await deliver(provider, event('subscription.updated'));
    expect(current().cancelAtPeriodEnd).toBe(false);
    expect(grants()).toHaveLength(2);
    const renewal = {
      ...receipt,
      payment_id: 'pay_next_year',
      created_at: '2027-04-01T12:00:00Z',
      refunds: [],
    };
    subscription.previous_billing_date = renewal.created_at;
    subscription.next_billing_date = '2028-04-01T12:00:00Z';
    remote(renewal, subscription);
    vi.setSystemTime(new Date(renewal.created_at));
    const renewed = event('payment.succeeded', {
      payment_id: renewal.payment_id,
    });
    await deliver(provider, renewed);
    await deliver(provider, renewed);
    expect(
      grants().filter((grant) => grant.paymentId === renewal.payment_id)
    ).toHaveLength(1);
    expect(current()).toMatchObject({
      paid: true,
      invoiceId: renewal.payment_id,
      priceId: 'PROD_year',
    });
    const refunded = refund(renewal);
    await deliver(provider, refunded);
    await deliver(provider, refunded);
    expect(current()).toMatchObject({ paid: false, status: 'canceled' });
    expect(refunds()).toHaveLength(1);
    expect(
      grants()
        .filter((grant) => grant.paymentId === renewal.payment_id)
        .every((grant) => grant.remainingAmount === 0)
    ).toBe(true);
  });
});

describe('订阅到期后的访问与账单显示', () => {
  const readCurrentPlan = getCurrentPlanAction as unknown as (input: {
    ctx: { user: { id: string } };
  }) => Promise<{
    success: boolean;
    data: {
      currentPlan: { id: string } | null;
      subscription: { id: string } | null;
    };
  }>;
  const now = new Date('2026-05-01T12:00:00Z');

  beforeEach(() => {
    vi.setSystemTime(now);
    fixtures.plans.push({
      id: 'free',
      prices: [],
      isFree: true,
      isLifetime: false,
    });
  });

  const cases = ['month', 'year'].flatMap((interval) =>
    ['active', 'trialing'].flatMap((status) =>
      [false, true, null].flatMap((cancelAtPeriodEnd) =>
        [-1, 0, 1].map((offset) => ({
          interval,
          status,
          cancelAtPeriodEnd,
          offset,
        }))
      )
    )
  );

  it.each(
    cases
  )('$interval/$status/取消=$cancelAtPeriodEnd/结束偏移=$offset：访问与账单按同一时间边界判断', async ({
    interval,
    status,
    cancelAtPeriodEnd,
    offset,
  }) => {
    const record = Object.assign(seed(), {
      paid: true,
      priceId: interval === 'year' ? 'PROD_year' : 'PROD_month',
      status,
      cancelAtPeriodEnd,
      periodEnd: new Date(now.getTime() + offset),
    });
    await addCredits({
      userId: 'user-1',
      amount: 80,
      type: 'REGISTER_GIFT',
      description: '尚未过期的原有积分',
      idempotencyKey: 'existing-balance',
      expireDays: 30,
    });
    expect(await checkPremiumAccess('user-1')).toBe(offset > 0);
    const plan = await readCurrentPlan({ ctx: { user: { id: 'user-1' } } });
    expect(plan.success).toBe(true);
    expect(plan.data.currentPlan?.id).toBe(offset > 0 ? 'pro' : 'free');
    expect(plan.data.subscription?.id ?? null).toBe(
      offset > 0 ? record.id : null
    );
    expect(balance()).toBe(80);
    expect(record).toMatchObject({ paid: true, status, cancelAtPeriodEnd });
  });

  it.each([
    false,
    true,
    null,
  ])('结束日期缺失、取消=%s 时不能当作有效订阅', async (cancelAtPeriodEnd) => {
    Object.assign(seed(), {
      paid: true,
      status: 'active',
      cancelAtPeriodEnd,
      periodEnd: null,
    });
    expect(await checkPremiumAccess('user-1')).toBe(false);
    const result = await readCurrentPlan({ ctx: { user: { id: 'user-1' } } });
    expect(result.data.currentPlan?.id).toBe('free');
  });

  it('新订阅已经到期，不能挡住同用户另一笔仍有效的订阅', async () => {
    Object.assign(seed(), {
      id: 'expired-newer',
      paid: true,
      status: 'active',
      periodEnd: now,
    });
    Object.assign(seed(), {
      id: 'valid-older',
      paid: true,
      status: 'active',
      periodEnd: new Date('2026-06-01T12:00:00Z'),
    });
    expect(await checkPremiumAccess('user-1')).toBe(true);
    const result = await readCurrentPlan({ ctx: { user: { id: 'user-1' } } });
    expect(result.data.subscription?.id).toBe('valid-older');
  });

  it('终身套餐没有账期结束时间，仍保留原有终身访问', async () => {
    Object.assign(seed('lifetime'), {
      paid: true,
      status: 'completed',
      periodEnd: null,
    });
    expect(await checkPremiumAccess('user-1')).toBe(true);
    const result = await readCurrentPlan({ ctx: { user: { id: 'user-1' } } });
    expect(result.data.currentPlan?.id).toBe('lifetime');
  });

  it('未来账期也不能让未付款或已失败的订阅获得访问', async () => {
    for (const [paid, status] of [
      [false, 'active'],
      [true, 'failed'],
      [true, 'past_due'],
      [true, 'canceled'],
    ] as const)
      Object.assign(seed(), {
        paid,
        status,
        periodEnd: new Date('2026-06-01T12:00:00Z'),
      });
    expect(await checkPremiumAccess('user-1')).toBe(false);
    const result = await readCurrentPlan({ ctx: { user: { id: 'user-1' } } });
    expect(result.data.currentPlan?.id).toBe('free');
  });
});

describe('Dodo 已付款账期不跟随未付款排期', () => {
  it.each([
    'month',
    'year',
  ] as const)('%s：旧收据配新排期、取消或撤销取消都不能续期，新付款确认后才续期', async (interval) => {
    seed();
    const receipt = paymentReceipt();
    const subscription = subscriptionRecord();
    const priceId = interval === 'year' ? 'PROD_year' : 'PROD_month';
    Object.assign(fixtures.state.payment[0], { priceId, interval });
    Object.assign(subscription, {
      product_id: priceId,
      payment_frequency_interval: interval === 'year' ? 'Year' : 'Month',
      next_billing_date:
        interval === 'year' ? '2027-04-01T12:00:00Z' : '2026-05-01T12:00:00Z',
    });
    receipt.metadata.priceId = priceId;
    subscription.metadata.priceId = priceId;
    const receipts = remote(receipt, subscription);
    const provider = new DodoProvider();
    await deliver(provider);
    const paidEnd = fixtures.state.payment[0].periodEnd;
    subscription.previous_billing_date = subscription.next_billing_date;
    subscription.next_billing_date =
      interval === 'year' ? '2028-04-01T12:00:00Z' : '2026-06-01T12:00:00Z';
    vi.setSystemTime(
      new Date(new Date(subscription.previous_billing_date).getTime() + 1000)
    );
    for (const canceled of [true, false]) {
      subscription.cancel_at_next_billing_date = canceled;
      for (const type of [
        'subscription.updated',
        'subscription.renewed',
        'subscription.unpaused',
      ]) {
        await deliver(provider, event(type, { payment_id: undefined }));
        expect(fixtures.state.payment[0].periodEnd).toEqual(paidEnd);
        expect(fixtures.state.payment[0].cancelAtPeriodEnd).toBe(canceled);
        expect(await checkPremiumAccess('user-1')).toBe(false);
      }
    }
    expect(grants()).toHaveLength(1);
    receipts.push({
      ...structuredClone(receipt),
      payment_id: 'pay_2',
      created_at: subscription.previous_billing_date,
    });
    await deliver(
      provider,
      event('payment.succeeded', { payment_id: 'pay_2' })
    );
    await deliver(
      provider,
      event('subscription.renewed', { payment_id: 'pay_2' })
    );
    await deliver(
      provider,
      event('payment.succeeded', { payment_id: 'pay_2' })
    );
    expect(fixtures.state.payment[0].periodEnd).toEqual(
      new Date(subscription.next_billing_date)
    );
    expect(await checkPremiumAccess('user-1')).toBe(true);
    expect(grants()).toHaveLength(2);
  });

  it.each([
    'month',
    'year',
  ] as const)('%s：首次付款回调迟到时，只确认该付款覆盖的账期', async (interval) => {
    const record = seed();
    const priceId = interval === 'year' ? 'PROD_year' : 'PROD_month';
    Object.assign(record, { priceId, interval });
    const receipt = paymentReceipt();
    receipt.metadata.priceId = priceId;
    const subscription = subscriptionRecord();
    Object.assign(subscription, {
      product_id: priceId,
      payment_frequency_interval: interval === 'year' ? 'Year' : 'Month',
      previous_billing_date:
        interval === 'year' ? '2027-04-01T12:00:00Z' : '2026-05-01T12:00:00Z',
      next_billing_date:
        interval === 'year' ? '2028-04-01T12:00:00Z' : '2026-06-01T12:00:00Z',
    });
    subscription.metadata.priceId = priceId;
    remote(receipt, subscription);
    vi.setSystemTime(
      new Date(new Date(subscription.previous_billing_date).getTime() + 1000)
    );
    await deliver(new DodoProvider());
    expect(record.periodStart).toEqual(new Date(receipt.created_at));
    expect(record.periodEnd).toEqual(
      new Date(subscription.previous_billing_date)
    );
    expect(await checkPremiumAccess('user-1')).toBe(false);
  });
});

describe('Dodo 工厂接口和结账', () => {
  it('选择测试环境，创建待付款记录并传递回跳同步标识', async () => {
    const provider = new DodoProvider();
    const result = await provider.createCheckout(checkoutParams());
    expect(provider.getProviderName()).toBe('dodo');
    expect(fixtures.sdkOptions[0].environment).toBe('test_mode');
    expect(result.id).toBe('SESSION_1');
    expect(current()).toMatchObject({
      paid: false,
      status: 'incomplete',
      scene: 'subscription',
      paymentSyncId: 'sync-1',
    });
    expect(fixtures.createSession).toHaveBeenCalledWith(
      expect.objectContaining({
        return_url: checkoutParams().successUrl,
        cancel_url: checkoutParams().cancelUrl,
        subscription_data: { trial_period_days: 0 },
        metadata: expect.objectContaining({
          userId: 'user-1',
          paymentSyncId: 'sync-1',
          priceId: 'PROD_month',
        }),
      }),
      { idempotencyKey: 'sync-1' }
    );
    expect(balance()).toBe(0);
  });

  it('生产模式使用生产 API，不改变其他支付商配置', () => {
    vi.stubEnv('DODO_DEBUG', 'false');
    new DodoProvider();
    expect(fixtures.sdkOptions[0].environment).toBe('live_mode');
  });

  it.each([
    'DODO_PAYMENTS_API_KEY',
    'DODO_PAYMENTS_WEBHOOK_KEY',
  ])('缺少 %s 时快速失败', (key) => {
    vi.stubEnv(key, '');
    expect(() => new DodoProvider()).toThrow('缺少');
  });

  it('拒绝站外价格、错误价格和禁用套餐', async () => {
    const provider = new DodoProvider();
    await expect(
      provider.createCheckout({ ...checkoutParams(), priceId: 'unknown' })
    ).rejects.toThrow('无效');
    fixtures.retrieveProduct.mockResolvedValueOnce({
      product_id: 'PROD_month',
      price: { type: 'recurring_price', currency: 'USD', price: 1 },
    });
    await expect(provider.createCheckout(checkoutParams())).rejects.toThrow(
      '不一致'
    );
    fixtures.plans[0].disabled = true;
    await expect(provider.createCheckout(checkoutParams())).rejects.toThrow(
      '无效'
    );
    expect(fixtures.createSession).not.toHaveBeenCalled();
  });

  it('积分包使用同一结账接口，禁止可自定金额产品', async () => {
    const provider = new DodoProvider();
    fixtures.retrieveProduct.mockResolvedValue({
      product_id: 'PROD_basic',
      price: { type: 'one_time_price', currency: 'USD', price: 990 },
    });
    await provider.createCreditCheckout({
      ...checkoutParams(),
      packageId: 'basic',
      priceId: 'PROD_basic',
    });
    expect(current()).toMatchObject({ scene: 'credit', type: 'one_time' });
    expect(
      fixtures.createSession.mock.calls[0][0].subscription_data
    ).toBeUndefined();
    fixtures.retrieveProduct.mockResolvedValue({
      product_id: 'PROD_basic',
      price: {
        type: 'one_time_price',
        currency: 'USD',
        price: 990,
        pay_what_you_want: true,
      },
    });
    await expect(
      provider.createCreditCheckout({
        ...checkoutParams(),
        packageId: 'basic',
        priceId: 'PROD_basic',
      })
    ).rejects.toThrow('不一致');
  });

  it('积分开关关闭不能购买积分包', async () => {
    fixtures.config.credits.enableCredits = false;
    await expect(
      new DodoProvider().createCreditCheckout({
        ...checkoutParams(),
        packageId: 'basic',
        priceId: 'PROD_basic',
      })
    ).rejects.toThrow('无效');
  });

  it('客户门户支持原客户和返回账单页', async () => {
    const result = await new DodoProvider().createCustomerPortal({
      customerId: 'cus_1',
      returnUrl: 'https://example.com/settings/billing',
    });
    expect(result.url).toContain('/portal/');
    expect(fixtures.portal).toHaveBeenCalledWith('cus_1', {
      return_url: 'https://example.com/settings/billing',
      send_email: false,
    });
  });
});

describe('Dodo 真实 SDK 验签', () => {
  it('拒绝伪造签名、缺少签名头和篡改正文', async () => {
    const provider = new DodoProvider();
    const payload = JSON.stringify(event());
    const headers = signed(payload);
    await expect(
      provider.handleWebhookEvent(payload, 'v1,invalid', headers)
    ).rejects.toThrow();
    await expect(provider.handleWebhookEvent(payload, 'valid')).rejects.toThrow(
      '缺少'
    );
    await expect(
      provider.handleWebhookEvent(
        payload.replace('bus_1', 'bus_other'),
        headers.get('webhook-signature')!,
        headers
      )
    ).rejects.toThrow();
    expect(fixtures.db.transaction).not.toHaveBeenCalled();
  });

  it('过期签名不能重放', async () => {
    const provider = new DodoProvider();
    const payload = JSON.stringify(event());
    const headers = signed(payload);
    vi.setSystemTime(new Date(Date.now() + 10 * 60 * 1000));
    await expect(
      provider.handleWebhookEvent(
        payload,
        headers.get('webhook-signature')!,
        headers
      )
    ).rejects.toThrow();
  });
});

describe('Dodo 付款、权益和积分', () => {
  it.each([
    { priceId: 'PROD_month', amount: 990, credits: 200, expected: 400 },
    { priceId: 'PROD_studio', amount: 3990, credits: 1200, expected: 1400 },
  ])('同一用户同月再次购买 $priceId，按新付款发积分并抵挡重复回调', async ({
    priceId,
    amount,
    credits,
    expected,
  }) => {
    fixtures.plans[0].credits.amount = 200;
    const price = {
      ...fixtures.prices[0],
      priceId: 'PROD_studio',
      amount: 3990,
    };
    fixtures.prices.push(price);
    fixtures.plans.push({
      id: 'studio',
      isFree: false,
      isLifetime: false,
      prices: [price],
      credits: { enable: true, amount: 1200, expireDays: 30 },
    });
    seed();
    remote(paymentReceipt(), subscriptionRecord());
    const provider = new DodoProvider();
    await deliver(provider);

    const second = seed();
    Object.assign(second, { id: 'sync-2', paymentSyncId: 'sync-2', priceId });
    const receipt = paymentReceipt();
    Object.assign(receipt, {
      payment_id: 'pay_2',
      subscription_id: 'sub_2',
      total_amount: amount,
      created_at: '2026-04-15T12:00:00Z',
    });
    receipt.metadata = {
      ...receipt.metadata,
      paymentSyncId: 'sync-2',
      priceId,
    };
    const subscription = subscriptionRecord();
    Object.assign(subscription, {
      subscription_id: 'sub_2',
      product_id: priceId,
      previous_billing_date: receipt.created_at,
      next_billing_date: '2026-05-15T12:00:00Z',
      metadata: receipt.metadata,
    });
    remote(receipt, subscription);
    vi.setSystemTime(new Date('2026-04-15T15:00:00Z'));
    await deliver(
      provider,
      event('payment.succeeded', {
        payment_id: 'pay_2',
        subscription_id: 'sub_2',
      })
    );
    await deliver(
      provider,
      event('subscription.active', {
        payment_id: null,
        subscription_id: 'sub_2',
      })
    );
    await deliver(
      provider,
      event('payment.succeeded', {
        payment_id: 'pay_2',
        subscription_id: 'sub_2',
      })
    );

    expect(balance()).toBe(expected);
    expect(grants()).toHaveLength(2);
    expect(grants().find((grant) => grant.paymentId === 'pay_2')?.amount).toBe(
      credits
    );
  });

  it('旧月度规则已发过的同一笔付款，切换新规则后也不能再发', async () => {
    seed();
    await addCredits({
      userId: 'user-1',
      amount: 1000,
      type: 'SUBSCRIPTION_RENEWAL',
      description: '旧规则的订阅积分',
      paymentId: 'pay_1',
      idempotencyKey: 'monthly:SUBSCRIPTION_RENEWAL:user-1:2026-04',
    });
    remote(paymentReceipt(), subscriptionRecord());
    await deliver(new DodoProvider());
    expect(balance()).toBe(1000);
    expect(grants()).toHaveLength(1);
    expect(grants()[0].idempotencyKey).toBe(
      'monthly:SUBSCRIPTION_RENEWAL:user-1:2026-04'
    );
  });

  it('同一付款连续二十次不同类型回调，只增加一份积分', async () => {
    seed();
    remote(paymentReceipt(), subscriptionRecord());
    const provider = new DodoProvider();
    const types = [
      'payment.succeeded',
      'subscription.active',
      'subscription.renewed',
      'subscription.unpaused',
      'subscription.plan_changed',
    ];
    for (let index = 0; index < 20; index++) {
      await deliver(provider, event(types[index % types.length]));
    }
    expect(balance()).toBe(1000);
    expect(grants()).toHaveLength(1);
    expect(grants()[0].paymentId).toBe('pay_1');
  });

  it('同一付款的多个回调同时处理，只增加一份积分', async () => {
    seed();
    remote(paymentReceipt(), subscriptionRecord());
    const provider = new DodoProvider();
    await Promise.all([
      deliver(provider),
      deliver(provider, event('subscription.active')),
      deliver(provider),
    ]);
    expect(balance()).toBe(1000);
    expect(grants()).toHaveLength(1);
  });

  it('同一付款的迟到回调跨了月份，也不能再次发放', async () => {
    seed();
    remote(paymentReceipt(), subscriptionRecord());
    const provider = new DodoProvider();
    await deliver(provider);
    vi.setSystemTime(new Date('2026-05-02T15:00:00Z'));
    await deliver(provider);
    expect(balance()).toBe(1000);
    expect(grants()).toHaveLength(1);
  });

  it('付款发放后，原有年付当月检查仍能识别已发额度', async () => {
    seed().priceId = 'PROD_year';
    const receipt = paymentReceipt();
    receipt.total_amount = 9900;
    const subscription = subscriptionRecord();
    subscription.product_id = 'PROD_year';
    subscription.payment_frequency_interval = 'Year';
    remote(receipt, subscription);
    await deliver(new DodoProvider());
    expect(await canAddCreditsByType('user-1', 'SUBSCRIPTION_RENEWAL')).toBe(
      false
    );
    expect(balance()).toBe(1000);
  });

  it.each([
    'subscription.active',
    'subscription.updated',
  ])('%s 兼容空付款编号并避免重复发积分', async (type) => {
    seed();
    remote(paymentReceipt(), subscriptionRecord());
    const provider = new DodoProvider();
    await deliver(provider, event(type, { payment_id: null, refund_id: null }));
    await deliver(provider, event('payment.succeeded'));
    expect(current()).toMatchObject({ paid: true, status: 'active' });
    expect(balance()).toBe(1000);
    expect(grants()).toHaveLength(1);
  });

  it.each([
    'subscription.active',
    'payment.succeeded',
  ])('首个通知为 %s 均只发一次订阅积分', async (first) => {
    seed();
    remote(paymentReceipt(), subscriptionRecord());
    const provider = new DodoProvider();
    await deliver(provider, event(first));
    await deliver(
      provider,
      event(
        first === 'subscription.active'
          ? 'payment.succeeded'
          : 'subscription.active'
      )
    );
    await deliver(provider);
    expect(balance()).toBe(1000);
    expect(grants()).toHaveLength(1);
    expect(grants()[0]).toMatchObject({
      type: 'SUBSCRIPTION_RENEWAL',
      paymentId: 'pay_1',
    });
    expect(current()).toMatchObject({
      paid: true,
      status: 'active',
      subscriptionId: 'sub_1',
      invoiceId: 'pay_1',
      customerId: 'cus_1',
    });
    expect(current().webhookProcessedAt).toBeInstanceOf(Date);
  });

  it.each([
    'credit',
    'lifetime',
  ])('%s 一次性支付重复通知不会重复发积分', async (scene) => {
    seed(scene);
    remote(paymentReceipt(scene));
    const provider = new DodoProvider();
    await deliver(
      provider,
      event('payment.succeeded', { subscription_id: undefined })
    );
    await deliver(
      provider,
      event('payment.succeeded', { subscription_id: undefined })
    );
    expect(balance()).toBe(scene === 'credit' ? 100 : 1000);
    expect(grants()).toHaveLength(1);
    expect(current()).toMatchObject({
      paid: true,
      status: 'completed',
      subscriptionId: null,
    });
  });

  it('年付首次只发月度额度，不一次发十二个月', async () => {
    seed().priceId = 'PROD_year';
    const receipt = paymentReceipt();
    receipt.total_amount = 9900;
    const subscription = subscriptionRecord();
    subscription.product_id = 'PROD_year';
    subscription.payment_frequency_interval = 'Year';
    subscription.next_billing_date = '2027-04-01T12:00:00Z';
    remote(receipt, subscription);
    await deliver(new DodoProvider());
    expect(balance()).toBe(1000);
    expect(current().interval).toBe('year');
    expect(grants()[0].idempotencyKey).toBe(
      `yearly:SUBSCRIPTION_RENEWAL:user-1:pay_1:${new Date(receipt.created_at).getTime()}:1`
    );
  });

  it('年付月底购买后每天重复检查，一年恰好发12期，没有第13期', async () => {
    seed().priceId = 'PROD_year';
    const receipt = paymentReceipt();
    receipt.total_amount = 9900;
    receipt.created_at = '2027-01-29T12:00:00Z';
    const subscription = subscriptionRecord();
    subscription.product_id = 'PROD_year';
    subscription.payment_frequency_interval = 'Year';
    subscription.previous_billing_date = receipt.created_at;
    subscription.next_billing_date = '2028-01-29T12:00:00Z';
    vi.setSystemTime(new Date(receipt.created_at));
    remote(receipt, subscription);
    const provider = new DodoProvider();
    await deliver(provider);
    const recipients = [
      { userId: 'user-1', priceId: 'PROD_year', paymentId: 'pay_1' },
    ];
    const periods = getYearlyCreditPeriods(new Date(receipt.created_at));
    for (const period of periods.slice(1)) {
      vi.setSystemTime(new Date(period.dueAt.getTime() - 1));
      await batchAddYearlyUsersMonthlyCredits(recipients);
      expect(grants()).toHaveLength(period.number - 1);
      vi.setSystemTime(period.dueAt);
      await batchAddYearlyUsersMonthlyCredits(recipients);
      await batchAddYearlyUsersMonthlyCredits(recipients);
      await deliver(provider);
      expect(grants()).toHaveLength(period.number);
    }
    vi.setSystemTime(new Date('2028-01-29T12:00:00Z'));
    await batchAddYearlyUsersMonthlyCredits(recipients);
    expect(grants()).toHaveLength(12);
    expect(
      grants().map((grant) => Number(grant.idempotencyKey.split(':').at(-1)))
    ).toEqual(Array.from({ length: 12 }, (_, index) => index + 1));
    expect(balance()).toBe(12000);
    const nextReceipt = {
      ...receipt,
      payment_id: 'pay_2',
      created_at: '2028-01-29T12:00:00Z',
    };
    subscription.previous_billing_date = nextReceipt.created_at;
    subscription.next_billing_date = '2029-01-29T12:00:00Z';
    remote(nextReceipt, subscription);
    await deliver(
      provider,
      event('payment.succeeded', { payment_id: 'pay_2' })
    );
    expect(
      grants().filter((grant) => grant.paymentId === 'pay_1')
    ).toHaveLength(12);
    expect(
      grants().filter((grant) => grant.paymentId === 'pay_2')
    ).toHaveLength(1);
  });

  it('年付同一期的任务并发运行也只发一次，月付流水不会挡住年付这期', async () => {
    seed().priceId = 'PROD_year';
    const receipt = paymentReceipt();
    receipt.total_amount = 9900;
    const subscription = subscriptionRecord();
    subscription.product_id = 'PROD_year';
    subscription.payment_frequency_interval = 'Year';
    subscription.next_billing_date = '2027-04-01T12:00:00Z';
    remote(receipt, subscription);
    await deliver(new DodoProvider());
    vi.setSystemTime(new Date('2026-05-01T12:00:00Z'));
    await addCredits({
      userId: 'user-1',
      paymentId: 'pay_monthly',
      type: 'SUBSCRIPTION_RENEWAL',
      amount: 200,
      description: '另一笔月付付款的积分',
      idempotencyKey: 'payment:SUBSCRIPTION_RENEWAL:user-1:pay_monthly',
    });
    const recipients = [
      { userId: 'user-1', priceId: 'PROD_year', paymentId: 'pay_1' },
    ];
    await Promise.all(
      Array.from({ length: 3 }, () =>
        batchAddYearlyUsersMonthlyCredits(recipients)
      )
    );
    expect(
      grants().filter((grant) => grant.paymentId === 'pay_1')
    ).toHaveLength(2);
    expect(balance()).toBe(2200);
  });

  it('年付不会在下个自然月1日提前发第二期，也不会补发已经错过的期数', async () => {
    seed().priceId = 'PROD_year';
    const receipt = paymentReceipt();
    receipt.total_amount = 9900;
    receipt.created_at = '2026-04-28T12:00:00Z';
    const subscription = subscriptionRecord();
    subscription.product_id = 'PROD_year';
    subscription.payment_frequency_interval = 'Year';
    subscription.next_billing_date = '2027-04-28T12:00:00Z';
    vi.setSystemTime(new Date(receipt.created_at));
    remote(receipt, subscription);
    await deliver(new DodoProvider());
    const recipients = [
      { userId: 'user-1', priceId: 'PROD_year', paymentId: 'pay_1' },
    ];
    vi.setSystemTime(new Date('2026-05-01T12:00:00Z'));
    await batchAddYearlyUsersMonthlyCredits(recipients);
    expect(grants()).toHaveLength(1);
    vi.setSystemTime(new Date('2026-06-28T12:00:00Z'));
    await batchAddYearlyUsersMonthlyCredits(recipients);
    expect(
      grants().map((grant) => Number(grant.idempotencyKey.split(':').at(-1)))
    ).toEqual([1, 3]);
  });

  it('新账期续费发新月份积分，迟到通知不把账期和收据倒退', async () => {
    seed();
    const receipt = paymentReceipt();
    const subscription = subscriptionRecord();
    const receipts = remote(receipt, subscription);
    const provider = new DodoProvider();
    await deliver(provider);
    vi.setSystemTime(new Date('2026-05-02T15:00:00Z'));
    const next = {
      ...structuredClone(receipt),
      payment_id: 'pay_2',
      created_at: '2026-05-01T12:00:00Z',
    };
    receipts.push(next);
    subscription.previous_billing_date = '2026-05-01T12:00:00Z';
    subscription.next_billing_date = '2026-06-01T12:00:00Z';
    await deliver(provider, event('subscription.renewed'));
    expect(balance()).toBe(2000);
    await deliver(provider);
    expect(balance()).toBe(2000);
    expect(current().invoiceId).toBe('pay_2');
    expect(current().periodEnd.toISOString()).toBe('2026-06-01T12:00:00.000Z');
  });

  it.each([
    'failed',
    'cancelled',
    'processing',
  ])('付款 %s 不发积分和开通权益', async (status) => {
    seed('credit');
    const receipt = paymentReceipt('credit');
    receipt.status = status;
    remote(receipt);
    await deliver(
      new DodoProvider(),
      event(`payment.${status}`, { subscription_id: undefined })
    );
    expect(balance()).toBe(0);
    expect(current().paid).toBe(false);
  });

  it.each([
    'on_hold',
    'past_due',
    'paused',
    'cancelled',
    'expired',
    'failed',
  ])('同步订阅 %s 状态但不增加积分', async (status) => {
    seed();
    const subscription = subscriptionRecord();
    remote(paymentReceipt(), subscription);
    const provider = new DodoProvider();
    await deliver(provider);
    subscription.status = status;
    await deliver(provider, event(`subscription.${status}`));
    expect(balance()).toBe(1000);
    expect(current().status).toBe(
      (
        {
          on_hold: 'past_due',
          cancelled: 'canceled',
          expired: 'canceled',
        } as Row
      )[status] ?? status
    );
  });

  it('普通期末取消保留当期权益且不扣积分', async () => {
    seed();
    const subscription = subscriptionRecord();
    remote(paymentReceipt(), subscription);
    const provider = new DodoProvider();
    await deliver(provider);
    subscription.cancel_at_next_billing_date = true;
    await deliver(provider, event('subscription.updated'));
    expect(balance()).toBe(1000);
    expect(current()).toMatchObject({
      status: 'active',
      paid: true,
      cancelAtPeriodEnd: true,
    });
    expect(fixtures.cancelSubscription).not.toHaveBeenCalled();
  });

  it.each([
    'global',
    'plan',
    'zero',
  ])('尊重 %s 积分配置，付款仍然入账', async (flag) => {
    seed();
    remote(paymentReceipt(), subscriptionRecord());
    if (flag === 'global') fixtures.config.credits.enableCredits = false;
    if (flag === 'plan') fixtures.plans[0].credits.enable = false;
    if (flag === 'zero') fixtures.plans[0].credits.amount = 0;
    await deliver(new DodoProvider());
    expect(balance()).toBe(0);
    expect(current().paid).toBe(true);
  });

  it('试用期的零元授权不发购买积分', async () => {
    seed();
    const subscription = subscriptionRecord();
    subscription.trial_period_days = 7;
    const receipt = paymentReceipt();
    receipt.total_amount = 0;
    remote(receipt, subscription);
    await deliver(new DodoProvider(), event('subscription.active'));
    expect(balance()).toBe(0);
    expect(current()).toMatchObject({ status: 'trialing', paid: true });
    expect(current().trialEnd).toBeInstanceOf(Date);
  });

  it('更新支付方式的授权付款不覆盖原收据或发积分', async () => {
    seed();
    const receipt = paymentReceipt();
    receipt.is_update_payment_method = true;
    remote(receipt, subscriptionRecord());
    await deliver(new DodoProvider());
    expect(grants()).toHaveLength(0);
    expect(current().invoiceId).toBeNull();
  });

  it('已终止订阅的迟到付款通知不新发积分或重新开通', async () => {
    seed();
    const subscription = subscriptionRecord();
    subscription.status = 'cancelled';
    remote(paymentReceipt(), subscription);
    await deliver(new DodoProvider());
    expect(balance()).toBe(0);
    expect(current()).toMatchObject({ paid: false, status: 'canceled' });
  });

  it('处理中和等待激活不能提前结束付款回跳同步', async () => {
    seed();
    const receipt = paymentReceipt();
    const subscription = subscriptionRecord();
    receipt.status = 'processing';
    subscription.status = 'pending';
    remote(receipt, subscription);
    const provider = new DodoProvider();
    await deliver(provider, event('payment.processing'));
    expect(current().webhookProcessedAt).toBeNull();
    receipt.status = 'succeeded';
    await deliver(provider);
    expect(current().webhookProcessedAt).toBeNull();
    expect(balance()).toBe(0);
    subscription.status = 'active';
    await deliver(provider, event('subscription.active'));
    expect(current().webhookProcessedAt).toBeInstanceOf(Date);
    expect(balance()).toBe(1000);
  });

  it('数据库写入失败时付款、余额和流水一起回滚，重试只发一次', async () => {
    seed();
    remote(paymentReceipt(), subscriptionRecord());
    const provider = new DodoProvider();
    fixtures.setFailPaymentUpdate(true);
    await expect(deliver(provider)).rejects.toThrow('模拟付款状态写入失败');
    expect(balance()).toBe(0);
    expect(grants()).toHaveLength(0);
    expect(current().paid).toBe(false);
    fixtures.setFailPaymentUpdate(false);
    await deliver(provider);
    await deliver(provider);
    expect(balance()).toBe(1000);
  });

  it('内部消息发送失败不撤销已入账付款', async () => {
    seed();
    remote(paymentReceipt(), subscriptionRecord());
    fixtures.notify.mockRejectedValue(new Error('模拟通知不可用'));
    await deliver(new DodoProvider());
    expect(balance()).toBe(1000);
    expect(current().paid).toBe(true);
  });

  it('已存在订阅可同步已配置的新套餐', async () => {
    seed();
    const subscription = subscriptionRecord();
    remote(paymentReceipt(), subscription);
    const provider = new DodoProvider();
    await deliver(provider);
    subscription.product_id = 'PROD_year';
    subscription.payment_frequency_interval = 'Year';
    subscription.next_billing_date = '2027-04-01T12:00:00Z';
    await deliver(provider, event('subscription.plan_changed'));
    expect(current()).toMatchObject({ priceId: 'PROD_year', interval: 'year' });
    expect(balance()).toBe(1000);
  });
});

describe('Dodo 退款与统一积分事务', () => {
  it('退款后成功付款列表暂时为空，试用或激活通知也不能绕过本地退款记录', async () => {
    seed();
    const receipt = paymentReceipt();
    const subscription = subscriptionRecord();
    remote(receipt, subscription);
    const provider = new DodoProvider();
    await deliver(provider);
    await deliver(provider, refund(receipt, 495));
    fixtures.listPayments.mockImplementation(() => ({
      async *[Symbol.asyncIterator]() {},
    }));
    subscription.trial_period_days = 90;
    await deliver(provider, event('subscription.active'));
    expect(current()).toMatchObject({ status: 'canceled', paid: false });
    expect(balance()).toBe(0);
  });

  it.each([
    'month',
    'year',
  ] as const)('%s 部分退款成功后立即失效，平台仍活跃或撤销取消也不恢复积分发放', async (interval) => {
    const record = seed();
    const priceId = interval === 'year' ? 'PROD_year' : 'PROD_month';
    Object.assign(record, { priceId, interval });
    const receipt = paymentReceipt();
    receipt.metadata.priceId = priceId;
    const subscription = subscriptionRecord();
    Object.assign(subscription, {
      product_id: priceId,
      payment_frequency_interval: interval === 'year' ? 'Year' : 'Month',
      next_billing_date:
        interval === 'year' ? '2027-04-01T12:00:00Z' : '2026-05-01T12:00:00Z',
    });
    subscription.metadata.priceId = priceId;
    remote(receipt, subscription);
    const provider = new DodoProvider();
    await deliver(provider);
    await consumeCredits({
      userId: 'user-1',
      amount: 200,
      description: '退款前已用积分',
    });
    await addCredits({
      userId: 'user-1',
      amount: 50,
      type: 'REGISTER_GIFT',
      description: '不属于退款的赠送积分',
      idempotencyKey: 'keep-gift',
    });
    const notification = refund(receipt, 495);
    await deliver(provider, notification);
    await deliver(provider, notification);
    expect(record).toMatchObject({
      status: 'canceled',
      paid: false,
      cancelAtPeriodEnd: false,
    });
    expect(balance()).toBe(50);
    expect(refunds()).toHaveLength(1);
    expect(refunds()[0].description).toContain('"fullRefund":false');
    expect(refunds()[0].description).toContain('"endsSubscription":true');
    subscription.cancel_at_next_billing_date = false;
    for (const type of [
      'payment.succeeded',
      'subscription.active',
      'subscription.unpaused',
      'subscription.updated',
    ]) {
      await deliver(provider, event(type));
      expect(record).toMatchObject({ status: 'canceled', paid: false });
      expect(await checkPremiumAccess('user-1')).toBe(false);
    }
    vi.setSystemTime(new Date('2026-05-01T12:00:00Z'));
    await batchAddYearlyUsersMonthlyCredits([
      { userId: 'user-1', priceId, paymentId: 'pay_1' },
    ]);
    expect(
      grants().filter((grant) => grant.paymentId === 'pay_1')
    ).toHaveLength(1);
    expect(balance()).toBe(50);
  });

  it.each([
    'month',
    'year',
  ] as const)('%s 部分退款先于付款成功通知时，迟到通知不能开通或发首期', async (interval) => {
    Object.assign(seed(), {
      priceId: interval === 'year' ? 'PROD_year' : 'PROD_month',
      interval,
    });
    const receipt = paymentReceipt();
    const subscription = subscriptionRecord();
    Object.assign(subscription, {
      product_id: interval === 'year' ? 'PROD_year' : 'PROD_month',
      payment_frequency_interval: interval === 'year' ? 'Year' : 'Month',
    });
    remote(receipt, subscription);
    const provider = new DodoProvider();
    await deliver(provider, refund(receipt, 495));
    await deliver(provider);
    await deliver(provider, event('subscription.active'));
    expect(current()).toMatchObject({ status: 'canceled', paid: false });
    expect(balance()).toBe(0);
    expect(grants()).toHaveLength(0);
  });

  it('后台按剩余积分价值退款，成功后收回全部剩余积分，金额取整不留下积分', async () => {
    seed();
    fixtures.plans[0].credits.amount = 200;
    const receipt = paymentReceipt();
    remote(receipt, subscriptionRecord());
    const provider = new DodoProvider();
    await deliver(provider);
    await consumeCredits({
      userId: 'user-1',
      amount: 163,
      description: '测试已用积分',
    });
    const grant = fixtures.state.creditTransaction.find(
      (row) => row.amount > 0
    )!;
    await addCredits({
      userId: 'user-1',
      amount: 50,
      type: 'REGISTER_GIFT',
      description: '其他赠送积分',
      idempotencyKey: 'unrelated-gift',
    });
    fixtures.state.paymentRefundRequest.push({
      id: 'request-1',
      userId: 'user-1',
      paymentId: 'pay_1',
      refundId: 'ref_1',
      mode: 'remaining',
      amount: 183,
      currency: 'USD',
      reclaimByGrant: { [grant.id]: 37 },
      status: 'pending',
    });
    const notification = refund(receipt, 183);
    await deliver(provider, notification);
    await deliver(provider, notification);
    expect(balance()).toBe(50);
    expect(refunds()).toHaveLength(1);
    expect(refunds()[0].amount).toBe(-37);
    expect(current()).toMatchObject({
      status: 'canceled',
      paid: false,
      cancelAtPeriodEnd: false,
    });
    expect(fixtures.state.paymentRefundRequest[0].status).toBe('succeeded');
  });

  it('退款处理中只预留本单积分，仍可使用其他订单或赠送积分', async () => {
    seed();
    remote(paymentReceipt(), subscriptionRecord());
    await deliver(new DodoProvider());
    const grant = fixtures.state.creditTransaction.find(
      (row) => row.amount > 0
    )!;
    fixtures.state.paymentRefundRequest.push({
      id: 'request-1',
      userId: 'user-1',
      paymentId: 'pay_1',
      reclaimByGrant: { [grant.id]: 1000 },
      status: 'pending',
    });
    await addCredits({
      userId: 'user-1',
      amount: 50,
      type: 'REGISTER_GIFT',
      description: '赠送积分',
      idempotencyKey: 'other-gift',
    });
    await consumeCredits({
      userId: 'user-1',
      amount: 50,
      description: '消耗赠送积分',
    });
    expect(grant.remainingAmount).toBe(1000);
    await expect(
      consumeCredits({
        userId: 'user-1',
        amount: 1,
        description: '不能消耗退款积分',
      })
    ).rejects.toThrow('退款处理中');
    expect(balance()).toBe(1000);
  });

  it('后台退款失败后解除积分预留，不扣积分也不撤销权益', async () => {
    seed();
    const receipt = paymentReceipt();
    remote(receipt, subscriptionRecord());
    const provider = new DodoProvider();
    await deliver(provider);
    fixtures.state.paymentRefundRequest.push({
      id: 'request-1',
      userId: 'user-1',
      paymentId: 'pay_1',
      refundId: 'ref_1',
      status: 'pending',
    });
    refund(receipt, 495);
    receipt.refunds[0].status = 'failed';
    await deliver(provider, event('refund.failed', { refund_id: 'ref_1' }));
    expect(balance()).toBe(1000);
    expect(current()).toMatchObject({ status: 'active', paid: true });
    expect(fixtures.state.paymentRefundRequest[0].status).toBe('failed');
  });

  it.each([
    'credit',
    'lifetime',
    'subscription',
  ])('%s 全额退款只回收原付款剩余额度，重复通知不多扣', async (scene) => {
    seed(scene);
    const receipt = paymentReceipt(scene);
    const subscription =
      scene === 'subscription' ? subscriptionRecord() : undefined;
    remote(receipt, subscription);
    const provider = new DodoProvider();
    await deliver(
      provider,
      event('payment.succeeded', {
        subscription_id: subscription?.subscription_id,
      })
    );
    const amount = balance();
    await consumeCredits({
      userId: 'user-1',
      amount: 10,
      description: '测试消耗',
    });
    await addCredits({
      userId: 'user-1',
      amount: 50,
      type: 'REGISTER_GIFT',
      description: '测试赠送',
      idempotencyKey: 'gift:user-1',
    });
    const notification = refund(receipt);
    await deliver(provider, notification);
    await deliver(provider, notification);
    expect(balance()).toBe(50);
    expect(refunds()).toHaveLength(1);
    expect(refunds()[0].amount).toBe(-(amount - 10));
    expect(current()).toMatchObject({ status: 'canceled', paid: false });
    expect(fixtures.cancelSubscription).toHaveBeenCalledTimes(
      scene === 'subscription' ? 1 : 0
    );
  });

  it('部分退款立即收回本单剩余可用积分并使本地权益失效', async () => {
    seed();
    const receipt = paymentReceipt();
    const subscription = subscriptionRecord();
    remote(receipt, subscription);
    const provider = new DodoProvider();
    await deliver(provider);
    await deliver(provider, refund(receipt, 495));
    expect(balance()).toBe(0);
    expect(current()).toMatchObject({
      status: 'canceled',
      paid: false,
      cancelAtPeriodEnd: false,
    });
    expect(subscription.cancel_at_next_billing_date).toBe(true);
  });

  it('多次部分退款累计全退收回全部余额', async () => {
    seed();
    const receipt = paymentReceipt();
    remote(receipt, subscriptionRecord());
    const provider = new DodoProvider();
    await deliver(provider);
    await deliver(provider, refund(receipt, 495));
    await deliver(provider, refund(receipt, 495, 'ref_2'));
    expect(balance()).toBe(0);
    expect(refunds()).toHaveLength(2);
    expect(current().paid).toBe(false);
  });

  it('取消平台订阅失败后仍可重试，已扣积分不重复扣', async () => {
    seed();
    const receipt = paymentReceipt();
    remote(receipt, subscriptionRecord());
    const provider = new DodoProvider();
    await deliver(provider);
    const notification = refund(receipt, 495);
    fixtures.cancelSubscription.mockRejectedValueOnce(
      new Error('模拟远端取消失败')
    );
    await expect(deliver(provider, notification)).rejects.toThrow(
      '模拟远端取消失败'
    );
    expect(balance()).toBe(0);
    await deliver(provider, notification);
    expect(balance()).toBe(0);
    expect(refunds()).toHaveLength(1);
    expect(current().cancelAtPeriodEnd).toBe(false);
    expect(fixtures.cancelSubscription).toHaveBeenCalledTimes(2);
  });

  it('退款先到、付款成功通知后到，不重新发积分或开通权益', async () => {
    seed();
    const receipt = paymentReceipt();
    remote(receipt, subscriptionRecord());
    const provider = new DodoProvider();
    await deliver(provider, refund(receipt));
    await deliver(provider);
    await deliver(provider, event('subscription.active'));
    expect(balance()).toBe(0);
    expect(grants()).toHaveLength(0);
    expect(current().paid).toBe(false);
  });

  it('退款通知丢失时从成功付款查询结果补齐退款并停止续费', async () => {
    seed();
    const receipt = paymentReceipt();
    const subscription = subscriptionRecord();
    remote(receipt, subscription);
    const provider = new DodoProvider();
    await deliver(provider);
    refund(receipt, 495);
    await deliver(provider, event('subscription.updated'));
    expect(balance()).toBe(0);
    expect(subscription.cancel_at_next_billing_date).toBe(true);
  });

  it('历史账期退款不撤销最新账期，但仍停止续费', async () => {
    seed();
    const receipt = paymentReceipt();
    const subscription = subscriptionRecord();
    const receipts = remote(receipt, subscription);
    const provider = new DodoProvider();
    await deliver(provider);
    vi.setSystemTime(new Date('2026-05-02T15:00:00Z'));
    receipts.push({
      ...structuredClone(receipt),
      payment_id: 'pay_2',
      created_at: '2026-05-01T12:00:00Z',
    });
    subscription.previous_billing_date = '2026-05-01T12:00:00Z';
    subscription.next_billing_date = '2026-06-01T12:00:00Z';
    await deliver(provider, event('subscription.renewed'));
    await deliver(provider, refund(receipt));
    expect(balance()).toBe(1000);
    expect(current()).toMatchObject({
      status: 'active',
      paid: true,
      invoiceId: 'pay_2',
      cancelAtPeriodEnd: true,
    });
  });

  it('退款写入后的数据库错误回滚余额、流水和权益', async () => {
    seed();
    const receipt = paymentReceipt();
    remote(receipt, subscriptionRecord());
    const provider = new DodoProvider();
    await deliver(provider);
    const notification = refund(receipt);
    fixtures.setFailPaymentUpdate(true);
    await expect(deliver(provider, notification)).rejects.toThrow(
      '模拟付款状态写入失败'
    );
    expect(balance()).toBe(1000);
    expect(refunds()).toHaveLength(0);
    expect(current().paid).toBe(true);
  });

  it.each([
    'refund.failed',
    'credit.added',
    'dispute.opened',
  ])('%s 不改变本地权益', async (type) => {
    seed();
    await deliver(new DodoProvider(), event(type));
    expect(fixtures.db.transaction).not.toHaveBeenCalled();
    expect(balance()).toBe(0);
  });

  it('平台查询仍未成功的退款不能撤销积分', async () => {
    seed();
    const receipt = paymentReceipt();
    remote(receipt, subscriptionRecord());
    const provider = new DodoProvider();
    await deliver(provider);
    const notification = refund(receipt);
    receipt.refunds[0].status = 'pending';
    await expect(deliver(provider, notification)).rejects.toThrow('未确认');
    expect(balance()).toBe(1000);
  });
});

describe('Dodo 工厂和 Webhook 路由', () => {
  it('通过原工厂选择 Dodo，不增加其他业务入口', () => {
    expect(getPaymentProvider().getProviderName()).toBe('dodo');
  });

  it('切换默认支付商后原 Dodo 回调和客户门户仍由 Dodo 处理', async () => {
    seed();
    remote(paymentReceipt(), subscriptionRecord());
    fixtures.config.payment.provider = 'stripe';
    const payload = JSON.stringify(event());
    const headers = signed(payload);
    await handleWebhookEvent(
      payload,
      headers.get('webhook-signature')!,
      'dodo',
      headers
    );
    expect(balance()).toBe(1000);
    await createCustomerPortal({ customerId: 'cus_1' }, 'dodo');
    expect(fixtures.portal).toHaveBeenCalledWith('cus_1', expect.anything());
  });

  it('路由缺少签名头返回 400', async () => {
    const request = new Request('https://example.com/api/webhooks/dodo', {
      method: 'POST',
      body: '{}',
    });
    const response = await POST(request as Parameters<typeof POST>[0]);
    expect(response.status).toBe(400);
  });

  it('路由业务写入成功返回 200，数据库失败返回 500 允许重试', async () => {
    seed();
    remote(paymentReceipt(), subscriptionRecord());
    const payload = JSON.stringify(event());
    const request = () =>
      new Request('https://example.com/api/webhooks/dodo', {
        method: 'POST',
        body: payload,
        headers: signed(payload),
      }) as Parameters<typeof POST>[0];
    fixtures.setFailPaymentUpdate(true);
    expect((await POST(request())).status).toBe(500);
    expect(balance()).toBe(0);
    fixtures.setFailPaymentUpdate(false);
    expect((await POST(request())).status).toBe(200);
    expect(balance()).toBe(1000);
  });

  it('三档套餐同时提供月付和取整后的八折年付，并保留旧产品反查', async () => {
    vi.stubEnv('NEXT_PUBLIC_PAYMENT_PROVIDER', 'dodo');
    vi.stubEnv('NEXT_PUBLIC_DODO_PRODUCT_STARTER_MONTHLY', 'pdt_dodo_starter');
    vi.stubEnv('NEXT_PUBLIC_DODO_PRODUCT_CREATOR_MONTHLY', 'pdt_dodo_creator');
    vi.stubEnv('NEXT_PUBLIC_DODO_PRODUCT_STUDIO_MONTHLY', 'pdt_dodo_studio');
    vi.stubEnv(
      'NEXT_PUBLIC_DODO_PRODUCT_STARTER_YEARLY',
      'pdt_dodo_starter_year'
    );
    vi.stubEnv(
      'NEXT_PUBLIC_DODO_PRODUCT_CREATOR_YEARLY',
      'pdt_dodo_creator_year'
    );
    vi.stubEnv(
      'NEXT_PUBLIC_DODO_PRODUCT_STUDIO_YEARLY',
      'pdt_dodo_studio_year'
    );
    vi.stubEnv('NEXT_PUBLIC_DODO_PRODUCT_PRO_MONTHLY', 'pdt_dodo_month');
    vi.stubEnv('NEXT_PUBLIC_DODO_PRODUCT_PRO_YEARLY', 'pdt_dodo_year');
    vi.stubEnv('NEXT_PUBLIC_DODO_PRODUCT_LIFETIME', 'pdt_dodo_lifetime');
    vi.stubEnv('NEXT_PUBLIC_DODO_PRODUCT_CREDITS_BASIC', 'pdt_dodo_basic');
    vi.stubEnv(
      'NEXT_PUBLIC_DODO_PRODUCT_CREDITS_STANDARD',
      'pdt_dodo_standard'
    );
    vi.stubEnv('NEXT_PUBLIC_DODO_PRODUCT_CREDITS_PREMIUM', 'pdt_dodo_premium');
    vi.stubEnv(
      'NEXT_PUBLIC_DODO_PRODUCT_CREDITS_ENTERPRISE',
      'pdt_dodo_enterprise'
    );
    vi.stubEnv('NEXT_PUBLIC_WAFFO_PRODUCT_PRO_MONTHLY', 'PROD_old_waffo');
    const actual =
      await vi.importActual<typeof import('@/config/website')>(
        '@/config/website'
      );
    expect(actual.websiteConfig.payment.provider).toBe('dodo');
    for (const [name, amount, yearlyAmount, credits] of [
      ['starter', 990, 9500, 200],
      ['creator', 1990, 19100, 500],
      ['studio', 3990, 38300, 1200],
    ] as const) {
      const plan = actual.websiteConfig.price.plans[name];
      expect(plan.credits).toMatchObject({ enable: true, amount: credits });
      expect(plan.prices).toEqual([
        {
          type: 'subscription',
          priceId: `pdt_dodo_${name}`,
          amount,
          currency: 'USD',
          interval: 'month',
        },
        {
          type: 'subscription',
          priceId: `pdt_dodo_${name}_year`,
          disabled: false,
          amount: yearlyAmount,
          currency: 'USD',
          interval: 'year',
        },
      ]);
      expect(actual.findPaymentPriceKey(plan.prices[0].priceId)).toEqual({
        provider: 'dodo',
        key: `${name}Monthly`,
      });
      expect(actual.findPaymentPriceKey(plan.prices[1].priceId)).toEqual({
        provider: 'dodo',
        key: `${name}Yearly`,
      });
    }
    expect(
      actual.websiteConfig.price.plans.pro.prices.map((price) => price.priceId)
    ).toEqual(['pdt_dodo_month', 'pdt_dodo_year']);
    expect(actual.websiteConfig.price.plans.lifetime.prices[0].priceId).toBe(
      'pdt_dodo_lifetime'
    );
    for (const name of ['basic', 'standard', 'premium', 'enterprise'])
      expect(actual.websiteConfig.credits.packages[name].price.priceId).toBe(
        `pdt_dodo_${name}`
      );
    expect(actual.findPaymentPriceKey('PROD_old_waffo')).toEqual({
      provider: 'waffo',
      key: 'proMonthly',
    });
  });
});

describe('Dodo 订单边界校验', () => {
  it.each([
    'business',
    'user',
    'product',
    'currency',
    'quantity',
    'session',
  ])('拒绝 %s 不匹配的一次性订单', async (field) => {
    seed('credit');
    const receipt = paymentReceipt('credit');
    if (field === 'business') receipt.business_id = 'bus_other';
    if (field === 'user') receipt.metadata.userId = 'another-user';
    if (field === 'product') receipt.product_cart[0].product_id = 'unknown';
    if (field === 'currency') receipt.currency = 'EUR';
    if (field === 'quantity') receipt.product_cart[0].quantity = 2;
    if (field === 'session') receipt.checkout_session_id = 'other-session';
    remote(receipt);
    await expect(
      deliver(
        new DodoProvider(),
        event('payment.succeeded', { subscription_id: undefined })
      )
    ).rejects.toThrow();
    expect(balance()).toBe(0);
  });

  it('没有站内订单不能发积分', async () => {
    remote(paymentReceipt(), subscriptionRecord());
    await expect(deliver(new DodoProvider())).rejects.toThrow('找不到');
    expect(balance()).toBe(0);
  });
});

describe('真实消耗计数与月付年付退款回归', () => {
  it.each([
    'month',
    'year',
  ] as const)('%s 消费、过期清理和重复退款保持消耗计数，保留其他积分', async (interval) => {
    const record = seed();
    const priceId = interval === 'year' ? 'PROD_year' : 'PROD_month';
    fixtures.plans[0].credits.amount = 100;
    Object.assign(record, {
      priceId,
      interval,
      invoiceId: 'pay-usage',
      paid: true,
      status: 'active',
    });
    await addSubscriptionCredits('user-1', priceId, new Date(), 'pay-usage');
    await addCredits({
      userId: 'user-1',
      amount: 100,
      type: 'SUBSCRIPTION_RENEWAL',
      description: '其他付款',
      paymentId: 'pay-other',
      idempotencyKey: 'other-payment',
      expireDays: 60,
    });
    await addCredits({
      userId: 'user-1',
      amount: 50,
      type: 'REGISTER_GIFT',
      description: '赠送积分',
      idempotencyKey: 'gift',
    });
    const consume = {
      userId: 'user-1',
      amount: 10,
      description: '真实消费',
      idempotencyKey: 'one-consumption',
    };
    await consumeCredits(consume);
    await consumeCredits(consume);
    const own = grants().find((entry) => entry.paymentId === 'pay-usage')!;
    expect(own).toMatchObject({ consumedAmount: 10, remainingAmount: 90 });
    expect(balance()).toBe(240);
    vi.setSystemTime(new Date('2026-05-04T15:00:00Z'));
    await processExpiredCreditsForUsers(['user-1']);
    expect(own).toMatchObject({ consumedAmount: 10, remainingAmount: 0 });
    expect(balance()).toBe(150);
    const entries = fixtures.state.creditTransaction as any;
    const summary = summarizeOrderCredits(entries, 'pay-usage');
    const purchased = subscriptionPurchasedCredits(
      entries,
      'pay-usage',
      interval === 'year',
      999
    );
    const originalAmount = interval === 'year' ? 12000 : 990;
    const amount = consumedCreditRefundAmount(
      originalAmount,
      purchased,
      summary.consumed,
      0,
      originalAmount
    );
    expect(amount).toBe(interval === 'year' ? 11900 : 891);
    const refundInput = {
      provider: 'dodo',
      refundId: 'refund-usage',
      record: record as any,
      paymentId: 'pay-usage',
      originalAmount,
      refundedAmount: amount,
    };
    await settlePaymentRefund(refundInput);
    await settlePaymentRefund(refundInput);
    expect(balance()).toBe(150);
    expect(own.consumedAmount).toBe(10);
    expect(refunds()).toHaveLength(1);
    expect(record).toMatchObject({ paid: false, status: 'canceled' });
  });

  it('一次消费跨两笔付款，分别累计实际扣除额，重复请求不多记', async () => {
    fixtures.plans[0].credits.amount = 100;
    await addSubscriptionCredits(
      'user-1',
      'PROD_month',
      new Date(),
      'pay-month'
    );
    await addSubscriptionCredits('user-1', 'PROD_year', new Date(), 'pay-year');
    await addCredits({
      userId: 'user-1',
      amount: 50,
      type: 'REGISTER_GIFT',
      description: '赠送积分',
      idempotencyKey: 'mixed-gift',
    });
    const input = {
      userId: 'user-1',
      amount: 130,
      description: '跨付款消费',
      idempotencyKey: 'mixed-consumption',
    };
    await consumeCredits(input);
    await consumeCredits(input);
    expect(
      grants().find((entry) => entry.paymentId === 'pay-month')
    ).toMatchObject({ consumedAmount: 100, remainingAmount: 0 });
    expect(
      grants().find((entry) => entry.paymentId === 'pay-year')
    ).toMatchObject({ consumedAmount: 30, remainingAmount: 70 });
    expect(
      grants().find((entry) => entry.type === 'REGISTER_GIFT')
    ).toMatchObject({ consumedAmount: 0, remainingAmount: 50 });
    expect(balance()).toBe(120);
  });
});

describe('通用生成失败返还与原扣分撤销', () => {
  async function grantForFailure(
    paymentId = 'pay-failure',
    amount = 200,
    expireDays = 30
  ) {
    await addCredits({
      userId: 'user-1',
      amount,
      expireDays,
      type: 'SUBSCRIPTION_RENEWAL',
      description: '原付款积分',
      paymentId,
      idempotencyKey: `grant:${paymentId}`,
    });
    return grants().find((entry) => entry.paymentId === paymentId)!;
  }
  const charge = (amount = 20, key = 'video:task-1') =>
    consumeCredits({
      userId: 'user-1',
      amount,
      description: '视频生成扣分',
      idempotencyKey: key,
    });
  const reverse = (key = 'video:task-1') =>
    refundFailedGeneration({
      userId: 'user-1',
      consumptionKey: key,
    });

  it('视频等生成任务复用统一入口，重发不重扣，确认失败只撤销一次', async () => {
    await grantForFailure();
    const input = { userId: 'user-1', taskId: 'video-task', credits: 20 };
    await chargeGenerationCredits(input);
    await chargeGenerationCredits(input);
    expect(balance()).toBe(180);
    expect(await settleGenerationCredits({ ...input, status: 'failed' })).toBe(
      true
    );
    expect(await settleGenerationCredits({ ...input, status: 'failed' })).toBe(
      false
    );
    expect(balance()).toBe(200);
    expect(
      summarizeOrderCredits(
        fixtures.state.creditTransaction as any,
        'pay-failure'
      ).consumed
    ).toBe(0);
  });

  it.each([
    'pending',
    'processing',
    'succeeded',
    'unknown',
  ] as const)('%s 不会返还，超时断网不会提前撤销扣分', async (status) => {
    await grantForFailure();
    const input = { userId: 'user-1', taskId: 'video-task', credits: 20 };
    await chargeGenerationCredits(input);
    expect(await settleGenerationCredits({ ...input, status })).toBe(false);
    expect(balance()).toBe(180);
    expect(
      fixtures.state.creditTransaction.filter((row) => row.type === 'REFUND')
    ).toHaveLength(0);
  });

  it('拒绝未识别状态和没有扣分记录的失败任务', async () => {
    await grantForFailure();
    await expect(
      settleGenerationCredits({
        userId: 'user-1',
        taskId: 'none',
        status: 'timeout' as any,
      })
    ).rejects.toThrow();
    await expect(
      settleGenerationCredits({
        userId: 'user-1',
        taskId: 'none',
        status: 'failed',
      })
    ).rejects.toThrow('找不到');
    expect(balance()).toBe(200);
  });

  it('失败撤销原批次用量和余额，保留有效期，重复失败只还一次', async () => {
    const original = await grantForFailure();
    const expiry = original.expirationDate;
    await charge();
    const usage = fixtures.state.creditTransaction.find(
      (row) => row.type === 'USAGE'
    )!;
    expect(usage.consumedGrants).toEqual({ [original.id]: 20 });
    expect(await reverse()).toBe(true);
    expect(await reverse()).toBe(false);
    expect(original).toMatchObject({
      consumedAmount: 0,
      remainingAmount: 200,
      expirationDate: expiry,
    });
    expect(balance()).toBe(200);
    const entry = fixtures.state.creditTransaction.find(
      (row) => row.idempotencyKey === `consumption-reversal:${usage.id}`
    )!;
    expect(entry).toMatchObject({ amount: 20, remainingAmount: 0 });
    expect(entry.paymentId).toBeUndefined();
    const summary = summarizeOrderCredits(
      fixtures.state.creditTransaction as any,
      'pay-failure'
    );
    expect(summary).toMatchObject({
      granted: 200,
      consumed: 0,
      remaining: 200,
    });
    expect(consumedCreditRefundAmount(990, 200, summary.consumed, 0, 990)).toBe(
      990
    );
    // 返还流水不是新额度，后续只能花原批次的200积分。
    await charge(200, 'second-task');
    await expect(charge(1, 'third-task')).rejects.toThrow('Insufficient');
  });

  it('一次任务跨月付、年付和赠送批次，逐笔恢复且不抹掉其他成功任务的消耗', async () => {
    const month = await grantForFailure('pay-month', 30, 10);
    const year = await grantForFailure('pay-year', 40, 20);
    await addCredits({
      userId: 'user-1',
      amount: 50,
      type: 'REGISTER_GIFT',
      description: '赠送',
      idempotencyKey: 'gift',
    });
    await charge(80);
    await charge(10, 'successful-task');
    await reverse();
    expect(month).toMatchObject({ consumedAmount: 0, remainingAmount: 30 });
    expect(year).toMatchObject({ consumedAmount: 0, remainingAmount: 40 });
    expect(grants().find((row) => row.type === 'REGISTER_GIFT')).toMatchObject({
      consumedAmount: 10,
      remainingAmount: 40,
    });
    expect(balance()).toBe(110);
  });

  it('原积分已过期时还原订单用量，但不延长有效期或恢复可用余额', async () => {
    const original = await grantForFailure('pay-failure', 200, 1);
    await charge();
    vi.setSystemTime(new Date('2026-04-04T12:00:00Z'));
    await processExpiredCreditsForUsers(['user-1']);
    await reverse();
    await reverse();
    expect(original).toMatchObject({ consumedAmount: 0, remainingAmount: 0 });
    expect(balance()).toBe(0);
    expect(
      fixtures.state.creditTransaction.filter((row) =>
        row.idempotencyKey?.endsWith(':expired')
      )
    ).toHaveLength(1);
    const summary = summarizeOrderCredits(
      fixtures.state.creditTransaction as any,
      'pay-failure'
    );
    expect(consumedCreditRefundAmount(990, 200, summary.consumed, 0, 990)).toBe(
      990
    );
    await processExpiredCreditsForUsers(['user-1']);
    expect(balance()).toBe(0);
  });

  it.each([
    'month',
    'year',
  ] as const)('%s 失败撤销后现金退款，恢复的积分仍由原订单完整回收', async (interval) => {
    const record = seed();
    Object.assign(record, {
      invoiceId: 'pay-failure',
      paid: true,
      status: 'active',
      interval,
    });
    await grantForFailure();
    await charge();
    await reverse();
    await settlePaymentRefund({
      provider: 'dodo',
      refundId: 'ref-failure',
      record: record as any,
      paymentId: 'pay-failure',
      originalAmount: 990,
      refundedAmount: 990,
    });
    expect(balance()).toBe(0);
    expect(
      summarizeOrderCredits(
        fixtures.state.creditTransaction as any,
        'pay-failure'
      )
    ).toMatchObject({ consumed: 0, remaining: 0, refunded: 200 });
  });

  it('现金退款先完成，之后生成失败撤销也不能让已退款积分复活', async () => {
    const record = seed();
    Object.assign(record, {
      invoiceId: 'pay-failure',
      paid: true,
      status: 'active',
    });
    await grantForFailure();
    await charge();
    await settlePaymentRefund({
      provider: 'dodo',
      refundId: 'ref-first',
      record: record as any,
      paymentId: 'pay-failure',
      originalAmount: 990,
      refundedAmount: 990,
    });
    expect(balance()).toBe(0);
    await reverse();
    expect(balance()).toBe(0);
    expect(
      summarizeOrderCredits(
        fixtures.state.creditTransaction as any,
        'pay-failure'
      )
    ).toMatchObject({ consumed: 0, remaining: 0, refunded: 200 });
  });

  it.each([
    'submitting',
    'pending',
    'review',
    'unknown',
  ])('原订单现金退款为%s时暂缓撤销，结算后可重试', async (status) => {
    await grantForFailure();
    await charge();
    fixtures.state.paymentRefundRequest.push({
      id: 'pending-refund',
      userId: 'user-1',
      paymentId: 'pay-failure',
      status,
    });
    await expect(reverse()).rejects.toThrow('正在退款');
    expect(balance()).toBe(180);
    expect(
      grants().find((row) => row.paymentId === 'pay-failure')!.consumedAmount
    ).toBe(20);
    fixtures.state.paymentRefundRequest[0].status = 'failed';
    await reverse();
    expect(balance()).toBe(200);
  });

  it('普通取消续费不阻止失败返还，其他用户不能撤销本人的扣分', async () => {
    const record = seed();
    Object.assign(record, {
      invoiceId: 'pay-failure',
      cancelAtPeriodEnd: true,
      status: 'active',
      paid: true,
    });
    await grantForFailure();
    await charge();
    await expect(
      reverseCreditConsumption({
        userId: 'other-user',
        consumptionKey: 'video:task-1',
      })
    ).rejects.toThrow('找不到');
    expect(balance()).toBe(180);
    await reverse();
    expect(balance()).toBe(200);
    expect(record).toMatchObject({
      cancelAtPeriodEnd: true,
      status: 'active',
      paid: true,
    });
  });

  it.each([
    null,
    {},
    { missing: 20 },
    { wrong: 19 },
  ])('拒绝缺失或错误的原扣分明细，不能凭空返还：%j', async (details) => {
    await grantForFailure();
    await charge();
    fixtures.state.creditTransaction.find(
      (row) => row.type === 'USAGE'
    )!.consumedGrants = details;
    await expect(reverse()).rejects.toThrow();
    expect(balance()).toBe(180);
    expect(
      fixtures.state.creditTransaction.filter((row) => row.type === 'REFUND')
    ).toHaveLength(0);
  });

  it('返还记账出错时原批次、订单用量和余额一起回滚，再次执行只返还一次', async () => {
    await grantForFailure();
    await charge();
    const insert = vi
      .spyOn(fixtures.db, 'insert')
      .mockImplementationOnce(() => {
        throw new Error('返还记录写入失败');
      });
    await expect(reverse()).rejects.toThrow('返还记录写入失败');
    insert.mockRestore();
    expect(balance()).toBe(180);
    expect(
      grants().find((row) => row.paymentId === 'pay-failure')
    ).toMatchObject({ consumedAmount: 20, remainingAmount: 180 });
    await reverse();
    await reverse();
    expect(balance()).toBe(200);
  });
});

it('消费记账失败时，新增消耗计数与原余额一起回滚', async () => {
  await addCredits({
    userId: 'user-1',
    amount: 100,
    type: 'SUBSCRIPTION_RENEWAL',
    description: '回滚验证',
    paymentId: 'pay-rollback',
    idempotencyKey: 'rollback-grant',
  });
  const insert = vi.spyOn(fixtures.db, 'insert').mockImplementationOnce(() => {
    throw new Error('模拟消费记账失败');
  });
  try {
    await expect(
      consumeCredits({ userId: 'user-1', amount: 10, description: '失败消费' })
    ).rejects.toThrow('模拟消费记账失败');
    expect(
      grants().find((entry) => entry.paymentId === 'pay-rollback')
    ).toMatchObject({ consumedAmount: 0, remainingAmount: 100 });
    expect(balance()).toBe(100);
  } finally {
    insert.mockRestore();
  }
});
