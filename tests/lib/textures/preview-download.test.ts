import { afterEach, expect, it, vi } from 'vitest';
import { GET } from '@/app/api/texture-preview-links/route';
import { defaultMaterialManifest } from '@/lib/textures/default-material-source';
import models from '@/lib/textures/catalog/prepared-models.json';

vi.mock('@/lib/textures/texture-r2-storage', () => ({
  textureR2Config: () => ({
    endpoint: 'https://storage.invalid/bucket',
    region: 'auto',
    accessKeyId: 'example',
    secretAccessKey: 'test-only-secret',
  }),
}));

const origin = 'https://site.invalid';
const hdr = '/environments/studio-4k.hdr';

it('接收首屏提前取得的文件，释放引用且不重复下载', async () => {
  const {
    startPreviewDownloads,
    acceptPreviewDownloads,
    downloadPreviewAsset,
  } = await import('@/lib/textures/preview-download');
  const files = new Map([[hdr, Promise.resolve(new Blob(['original']))]]);
  const links = Promise.resolve({ [hdr]: 'https://storage.invalid/light.br' });
  vi.stubGlobal('window', { __textureWarm: { files, links } });
  vi.stubGlobal('location', new URL(origin));
  const read = globalThis.fetch;
  const request = vi.fn();
  vi.stubGlobal('fetch', request);
  const url = origin + hdr;
  acceptPreviewDownloads(
    startPreviewDownloads([url], new AbortController().signal)
  );
  expect(
    await downloadPreviewAsset(url, async (address) =>
      (await read(address)).text()
    )
  ).toBe('original');
  expect(request).not.toHaveBeenCalled();
  expect(files.size).toBe(0);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

it('仅签发默认两组五张原图、木箱和灯光的固定下载地址', async () => {
  const links: Record<string, string> = await (await GET()).json();
  const manifest = defaultMaterialManifest(origin, true);
  const first = defaultMaterialManifest(origin, true, 1024);
  if (first.kind !== 'images') throw new Error('Missing preview files.');
  if (manifest.kind !== 'images') throw new Error('Missing default files.');
  expect(Object.keys(links).sort()).toEqual(
    [
      ...manifest.files!.map(({ url }) => new URL(url).pathname),
      ...first.files!.map(({ url }) => new URL(url).pathname),
      `/api/texture-assets/${models['storage-chest'].current.file}`,
      '/api/texture-assets/showcase/v1-storage-chest.glb',
      hdr,
    ].sort()
  );
  for (const [path, address] of Object.entries(links)) {
    const url = new URL(address);
    const key =
      path === hdr
        ? 'environments/studio-4k-0e668c7a13101343.hdr.br'
        : path.endsWith('storage-chest-current-96f2c6281cea61d1.bin')
          ? 'prepared/v2/storage-chest-current-96f2c6281cea61d1.bin.br'
          : path.startsWith('/textures/oak-bf974d78/')
            ? path.replace('/textures/oak-bf974d78/', 'default-oak/bf974d78/')
            : path.slice('/api/texture-assets/'.length);
    expect(url.pathname).toBe(`/bucket/materials/${key}`);
    expect(url.searchParams.has('X-Amz-Signature')).toBe(true);
    expect(address).not.toContain('test-only-secret');
  }
});

it('直连失败后改用原地址，私有文件不走公共下载入口', async () => {
  const { downloadPreviewAsset } = await import(
    '@/lib/textures/preview-download'
  );
  vi.stubGlobal('location', new URL(origin));
  const direct = 'https://storage.invalid/light';
  const fetchLinks = vi.fn(async () => Response.json({ [hdr]: direct }));
  vi.stubGlobal('fetch', fetchLinks);
  const privateFile = `${origin}/api/texture-generation/123/maps/color`;
  const load = vi.fn(async (url: string) => {
    if (url === direct) throw new Error('Network unavailable');
    return url;
  });
  expect(await downloadPreviewAsset(privateFile, load)).toBe(privateFile);
  expect(fetchLinks).not.toHaveBeenCalled();
  expect(await downloadPreviewAsset(origin + hdr, load)).toBe(origin + hdr);
  expect(load.mock.calls).toEqual([[privateFile], [direct], [origin + hdr]]);
});

it('链接服务出错时仍可使用原下载路径', async () => {
  const { downloadPreviewAsset } = await import(
    '@/lib/textures/preview-download'
  );
  vi.stubGlobal('location', new URL(origin));
  vi.stubGlobal('fetch', async () => new Response(null, { status: 503 }));
  expect(await downloadPreviewAsset(origin + hdr, async (url) => url)).toBe(
    origin + hdr
  );
});

it.each([
  true,
  false,
])('提前下载只发一次请求，失败时使用原文件 (成功 %s)', async (ok) => {
  const {
    startPreviewDownloads,
    acceptPreviewDownloads,
    downloadPreviewAsset,
  } = await import('@/lib/textures/preview-download');
  vi.stubGlobal('location', new URL(origin));
  const direct = 'https://storage.invalid/light.br';
  const request = vi.fn(async (address: string | URL) => {
    if (String(address) === origin + '/api/texture-preview-links')
      return Response.json({ [hdr]: direct });
    if (address === direct)
      return new Response('original', { status: ok ? 200 : 503 });
    throw new Error('Unexpected request');
  });
  const read = globalThis.fetch;
  vi.stubGlobal('fetch', request);
  const url = origin + hdr;
  const ports = startPreviewDownloads([url], new AbortController().signal);
  acceptPreviewDownloads(ports);
  const result = await downloadPreviewAsset(url, async (address) =>
    address === url ? 'fallback' : (await read(address)).text()
  );
  expect(result).toBe(ok ? 'original' : 'fallback');
  expect(request).toHaveBeenCalledTimes(2);
});

it('支持首屏计时的浏览器先绘制页面再开始下载大文件', async () => {
  const {
    startPreviewDownloads,
    acceptPreviewDownloads,
    downloadPreviewAsset,
  } = await import('@/lib/textures/preview-download');
  vi.stubGlobal('location', new URL(origin));
  let paint!: () => void;
  vi.stubGlobal(
    'PerformanceObserver',
    class {
      static supportedEntryTypes = ['paint'];
      constructor(callback: PerformanceObserverCallback) {
        paint = () =>
          callback(
            {
              getEntriesByName: (name: string) =>
                name === 'first-contentful-paint' ? [{}] : [],
            } as unknown as PerformanceObserverEntryList,
            this as unknown as PerformanceObserver
          );
      }
      observe() {}
      disconnect() {}
    }
  );
  const request = vi.fn(async (address: string | URL) =>
    String(address).startsWith(origin)
      ? Response.json({ [hdr]: 'https://storage.invalid/light.br' })
      : new Response('original')
  );
  vi.stubGlobal('fetch', request);
  const url = origin + hdr;
  acceptPreviewDownloads(
    startPreviewDownloads([url], new AbortController().signal)
  );
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(request).toHaveBeenCalledTimes(1);
  paint();
  expect(await downloadPreviewAsset(url, async (address) => address)).toMatch(
    /^blob:/
  );
  expect(request).toHaveBeenCalledTimes(2);
});
