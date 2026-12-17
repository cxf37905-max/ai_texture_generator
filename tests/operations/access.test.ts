import { expect, it, vi } from 'vitest';
import { POST } from '../../src/app/api/operations/route';
import { syncBills } from '../../src/operations/sync-action';
const state = vi.hoisted(() => ({
  getDb: vi.fn(),
  getSession: vi.fn(),
  reconcile: vi.fn(),
}));
vi.mock('@/db', () => ({ getDb: state.getDb }));
vi.mock('@/lib/server', () => ({ getSession: state.getSession }));
vi.mock('@/operations/billing', () => ({ reconcile: state.reconcile }));
vi.mock('next/navigation', () => ({
  notFound() {
    throw new Error('无管理权限');
  },
  redirect: vi.fn(),
}));
function request(extra: object) {
  const body = JSON.stringify({
    visitor: crypto.randomUUID(),
    kind: 'visit',
    source: null,
    entry: 'home',
    host: '',
    ...extra,
  });
  return new Request('https://example.org/api/operations', {
    method: 'POST',
    body,
    headers: {
      'content-type': 'application/json',
      origin: 'https://example.org',
      'content-length': String(body.length),
    },
  });
}
it('访客接口不能写入付款、积分或指定账号', async () => {
  for (const data of [
    { kind: 'paid' },
    { kind: 'refund' },
    { amount: 1 },
    { actor: 'a' },
  ])
    expect((await POST(request(data))).status).toBe(400);
  expect(state.getDb).not.toHaveBeenCalled();
});
it('管理员不计入访问量', async () => {
  state.getSession.mockResolvedValue({ user: { role: 'admin' } });
  expect((await POST(request({}))).status).toBe(204);
  expect(state.getDb).not.toHaveBeenCalled();
});
it('未登录和普通用户都不能读取账单', async () => {
  for (const user of [null, { user: { role: 'user' } }]) {
    state.getSession.mockResolvedValue(user);
    await expect(syncBills()).rejects.toThrow('无管理权限');
  }
  expect(state.reconcile).not.toHaveBeenCalled();
});
