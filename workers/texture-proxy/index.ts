import { serveTextureRequest } from '../../src/lib/textures/texture-proxy';

export default {
  async fetch(
    request: Request,
    _env: unknown,
    context: { waitUntil: (task: Promise<unknown>) => void }
  ) {
    const path = new URL(request.url).pathname.split('/').filter(Boolean);
    // 来源清单升级时隔离旧缓存，避免继续返回旧的下载地址。
    const cache = await caches.open('texture-source-v7');
    if (request.method === 'GET') {
      const cached = await cache.match(request);
      if (cached) return cached;
    }
    const response = await serveTextureRequest(request, path);
    if (request.method === 'GET' && response.ok)
      context.waitUntil(cache.put(request, response.clone()));
    return response;
  },
};
