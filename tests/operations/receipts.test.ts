import { it, vi, expect } from 'vitest';
import { recordReceipt } from '../../src/operations/receipts';
const stub = vi.hoisted(() => ({
  insert: vi.fn(),
  message: vi.fn(),
  execute: vi.fn(),
}));
vi.mock('@/db', () => ({ getDb: async () => stub }));
vi.mock('@/operations/alerts', () => ({ message: stub.message }));
vi.mock('@/config/website', () => ({
  findPaymentPriceKey: () => ({ key: 'starterMonthly' }),
}));
it('同一笔收款重放只通知一次，退款单独记账，不展示用户编号', async () => {
  const ids = new Set<string>();
  stub.insert.mockReturnValue({
    values: ({ id }: { id: string }) => ({
      onConflictDoNothing: () => ({
        returning: () => {
          if (ids.has(id)) return [];
          ids.add(id);
          return [{ id }];
        },
      }),
    }),
  });
  stub.execute.mockResolvedValue([{ total: 990, source: 'google' }]);
  const entry = {
    id: 'receipt',
    actor: 'private-id',
    at: new Date(),
    price: 'plan',
    currency: 'USD',
    amount: 990,
    country: 'US',
  };
  await recordReceipt({ ...entry, kind: 'paid' });
  await recordReceipt({ ...entry, kind: 'paid' });
  await recordReceipt({ ...entry, kind: 'refund' });
  expect(stub.message).toHaveBeenCalledTimes(2);
  expect(stub.message.mock.calls[0][0]).toContain('美国');
  expect(stub.message.mock.calls[0][0]).not.toContain('private-id');
  expect(stub.message.mock.calls[1][0]).toContain('退款成功');
});
