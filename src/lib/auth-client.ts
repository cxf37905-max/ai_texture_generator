import {
  adminClient,
  apiKeyClient,
  inferAdditionalFields,
  lastLoginMethodClient,
} from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';
import type { auth } from './auth';
import { getBaseUrl } from './urls';

/**
 * https://www.better-auth.com/docs/installation#create-client-instance
 */
export const authClient = createAuthClient({
  baseURL: getBaseUrl(),
  fetchOptions: {
    onRequest(context) {
      const requestUrl = new URL(context.url);
      if (requestUrl.pathname.endsWith('/get-session')) {
        // 菜单和服务端权限使用同一份最新身份。
        requestUrl.searchParams.set('disableCookieCache', 'true');
        context.url = requestUrl.toString();
      }
      return context;
    },
  },
  plugins: [
    lastLoginMethodClient(),
    // https://www.better-auth.com/docs/plugins/admin#add-the-client-plugin
    adminClient(),
    // https://www.better-auth.com/docs/plugins/api-key#add-the-client-plugin
    apiKeyClient(),
    // https://www.better-auth.com/docs/concepts/typescript#inferring-additional-fields-on-client
    inferAdditionalFields<typeof auth>(),
  ],
});
