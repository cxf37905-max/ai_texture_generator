import type { FileProgress } from './material-progress';
type PreviewLinks = Record<string, string>;

declare global {
  interface Window {
    __textureSelection?: { clicked: boolean; controller: AbortController };
    __textureStarted?: boolean;
    __textureWarm?: {
      links: Promise<PreviewLinks>;
      files: Map<string, Promise<Blob | null>>;
      progress?: Map<
        string,
        { loaded: number; total: number; notify?: FileProgress }
      >;
    };
  }
}

let pending: Promise<PreviewLinks> | undefined;
let refreshAt = 0;

export function previewLinks(origin: string) {
  if (!pending || Date.now() >= refreshAt) {
    refreshAt = Date.now() + 3600000;
    // Also bundled into workers, where there is no Window.
    const host = globalThis.window;
    if (host) host.__textureStarted = true;
    const early = host?.__textureWarm;
    pending =
      early?.links ??
      fetch(new URL('/api/texture-preview-links', origin), {
        signal: AbortSignal.timeout(4000),
      })
        .then(async (response) => {
          if (!response.ok) throw new Error('Unable to get preview links.');
          return (await response.json()) as PreviewLinks;
        })
        .catch(() => {
          refreshAt = Date.now() + 30000;
          return {};
        });
  }
  return pending;
}

// 页面能响应点击时，字体等首屏资源可能还在下载。等首屏画出来再取大文件。
function waitForFirstContent() {
  const paint = 'first-contentful-paint';
  if (
    typeof PerformanceObserver === 'undefined' ||
    !PerformanceObserver.supportedEntryTypes?.includes('paint') ||
    performance.getEntriesByName(paint).length
  )
    return;
  return new Promise<void>((resolve) => {
    const observer = new PerformanceObserver((entries) => {
      if (entries.getEntriesByName(paint).length) finish();
    });
    // 后台标签页可能一直没有绘制事件。
    const timer = setTimeout(finish, 1500);
    function finish() {
      clearTimeout(timer);
      observer.disconnect();
      resolve();
    }
    observer.observe({ type: 'paint', buffered: true });
  });
}

// 预览挂载后，趁渲染程序启动时下载。直接传递文件，不依赖浏览器缓存。
export function startPreviewDownloads(urls: string[], signal: AbortSignal) {
  const ports: Record<string, MessagePort> = {};
  const firstContent = waitForFirstContent();
  for (const url of urls) {
    const { origin, pathname } = new URL(url);
    if (origin !== location.origin) continue;
    const { port1, port2 } = new MessageChannel();
    let last = -Infinity;
    const notify = (loaded: number, total: number) => {
      const now = performance.now();
      if (now - last < 120 && loaded !== total) return;
      last = now;
      port1.postMessage({ loaded, total });
    };
    ports[url] = port2;
    void previewLinks(origin)
      .then(async (links) => {
        const address = links[pathname];
        if (!address) return null;
        await firstContent;
        const files = globalThis.window?.__textureWarm?.files;
        const warmed = files?.get(pathname);
        if (warmed) {
          files?.delete(pathname);
          const state =
            globalThis.window?.__textureWarm?.progress?.get(pathname);
          if (state) {
            state.notify = notify;
            notify(state.loaded, state.total);
          }
          const blob = await warmed;
          globalThis.window?.__textureWarm?.progress?.delete(pathname);
          if (blob) return blob;
        }
        const response = await fetch(address, { signal, priority: 'low' });
        if (!response.ok) return null;
        if (!pathname.startsWith('/textures/oak-') || !response.body)
          return response.blob();
        let loaded = 0;
        const total = Number(response.headers.get('content-length'));
        return new Response(
          response.body.pipeThrough(
            new TransformStream<Uint8Array, Uint8Array>({
              transform(chunk, output) {
                loaded += chunk.byteLength;
                notify(loaded, total);
                output.enqueue(chunk);
              },
            })
          )
        ).blob();
      })
      .catch(() => null)
      .then((blob) => {
        port1.postMessage(blob);
        port1.close();
      });
  }
  return ports;
}

let downloads: Record<string, MessagePort> = {};
export function acceptPreviewDownloads(ports: Record<string, MessagePort>) {
  downloads = ports;
}

// 保留原来的站内地址作为后备。用户自己的贴图不走公共下载链接。
export async function downloadPreviewAsset<T>(
  url: string,
  load: (address: string) => Promise<T>,
  progress?: FileProgress
): Promise<T> {
  const port = downloads[url];
  if (port) {
    delete downloads[url];
    const blob = await new Promise<Blob | null>((resolve) => {
      port.onmessage = ({ data }) => {
        if (data && 'loaded' in data) progress?.(data.loaded, data.total);
        else resolve(data);
      };
      port.onmessageerror = () => resolve(null);
    });
    port.close();
    if (!blob) return load(url);
    const local = URL.createObjectURL(blob);
    try {
      return await load(local);
    } catch {
      return load(url);
    } finally {
      URL.revokeObjectURL(local);
    }
  }
  if (globalThis.location?.href && url.startsWith(`${location.origin}/`)) {
    const { pathname } = new URL(url);
    if (
      pathname.startsWith('/api/texture-assets/') ||
      pathname.startsWith('/textures/oak-bf974d78/') ||
      pathname === '/environments/studio-4k.hdr'
    ) {
      const direct = (await previewLinks(location.origin))[pathname];
      if (direct) {
        try {
          return await load(direct);
        } catch {
          // 网络拦截跨域下载、链接过期或传输中断时，仍可读取同一份原文件。
        }
      }
    }
  }
  return load(url);
}
