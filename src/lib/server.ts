import 'server-only';

import { headers } from 'next/headers';
import { cache } from 'react';
import { auth } from './auth';

/**
 * Get the current session
 *
 * NOTICE: do not call it from middleware
 */
export const getSession = cache(async () => {
  const session = await auth.api.getSession({
    headers: await headers(),
    // 权限判断读取数据库中的最新身份，避免使用修改角色前的缓存。
    query: { disableCookieCache: true },
  });

  return session;
});
