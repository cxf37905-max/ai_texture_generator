import { beforeEach, describe, expect, it, vi } from 'vitest';

const fixtures = vi.hoisted(() => ({
  getSession: vi.fn(),
  headers: new Headers({ 'x-request-id': 'test-session' }),
}));
vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({ headers: async () => fixtures.headers }));
vi.mock('@/lib/auth', () => ({
  auth: { api: { getSession: fixtures.getSession } },
}));

import { getSession } from '@/lib/server';

beforeEach(() => vi.clearAllMocks());

describe('服务端读取最新权限', () => {
  it.each([
    'admin',
    'user',
  ])('角色为 %s 时读取实际身份并绕过旧缓存', async (role) => {
    const session = { user: { id: 'user-1', role } };
    fixtures.getSession.mockResolvedValue(session);

    expect(await getSession()).toEqual(session);
    expect(fixtures.getSession).toHaveBeenCalledWith({
      headers: fixtures.headers,
      query: { disableCookieCache: true },
    });
  });

  it('未登录时不生成身份', async () => {
    fixtures.getSession.mockResolvedValue(null);
    expect(await getSession()).toBeNull();
  });
});
