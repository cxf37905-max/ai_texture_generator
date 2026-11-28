import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/urls', () => ({ getBaseUrl: () => 'http://localhost:3000' }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('客户端身份缓存', () => {
  it('旧缓存是普通用户时，仍获取数据库中的管理员身份', async () => {
    const requests: URL[] = [];
    vi.stubGlobal('fetch', async (input: string | URL | Request) => {
      const url = new URL(input instanceof Request ? input.url : input);
      requests.push(url);
      const role =
        url.searchParams.get('disableCookieCache') === 'true'
          ? 'admin'
          : 'user';
      return Response.json({ user: { id: 'user-1', role }, session: {} });
    });

    const { authClient } = await import('@/lib/auth-client');
    const result = await authClient.getSession();

    expect(result.error).toBeNull();
    expect(result.data?.user.role).toBe('admin');
    expect(requests[0].pathname).toBe('/api/auth/get-session');
  });

  it('只刷新身份请求，不改写其他认证请求', async () => {
    const requests: URL[] = [];
    vi.stubGlobal('fetch', async (input: string | URL | Request) => {
      requests.push(new URL(input instanceof Request ? input.url : input));
      return Response.json({ success: true });
    });
    const { authClient } = await import('@/lib/auth-client');
    await authClient.signOut();

    expect(requests[0].pathname).toBe('/api/auth/sign-out');
    expect(requests[0].searchParams.has('disableCookieCache')).toBe(false);
  });
});
