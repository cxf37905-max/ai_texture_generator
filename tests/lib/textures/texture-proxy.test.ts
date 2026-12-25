import { afterEach, describe, expect, it, vi } from 'vitest';
import { serveTextureRequest } from '../../../src/lib/textures/texture-proxy';
import { textureSourceManifest } from '../../../src/lib/textures/texture-source-manifest';
import { archiveTextureChannel } from '../../../src/lib/textures/read-source-material';

afterEach(() => vi.unstubAllGlobals());

vi.mock('@/lib/textures/ambient-material-archive', () => ({
  ambientMaterialManifest: async (asset: string, size: number) => ({
    kind: 'archive',
    url: `https://ambientcg.com/get?file=${asset}_${size === 2048 ? '2K' : '1K'}-PNG.zip`,
  }),
}));

describe('浏览器按需取图', () => {
  it('公共图片可直连并有站内备用，普通网盘仍走代理', async () => {
    for (const asset of [
      'external-vx_acacia_fence_post',
      'FantasyCastleStone',
    ]) {
      const response = await serveTextureRequest(
        new Request(`https://textures.example.com/manifest/${asset}?size=2048`),
        ['manifest', asset]
      );
      expect(response.headers.get('cache-control')).toContain('s-maxage=3600');
      const file = (await response.json()).files[0];
      expect(file.url).toContain('https://textures.example.com/file-0/');
      if (asset === 'FantasyCastleStone')
        expect(file.directUrl).toBeUndefined();
      else
        expect(file.directUrl).toMatch(
          /^https:\/\/raw\.githubusercontent\.com\/Null-MC\/Textureless\//
        );
    }
  });
  it.each([
    [
      'https://acg-download.struffelproductions.com/file/ambientCG-Web/download/id/Chipboard001_2K-PNG.zip',
      true,
    ],
    [
      'https://other.invalid/file/ambientCG-Web/download/id/Chipboard001_2K-PNG.zip',
      false,
    ],
    [
      'https://acg-download.struffelproductions.com/file/ambientCG-Web/download/id/Chipboard001_1K-PNG.zip',
      false,
    ],
    [null, false],
  ] as const)('只允许同一份原版素材直连，保留本站备用地址 %s', async (location, allowed) => {
    const fetchSource = vi.fn(async () => {
      if (!location) throw new Error('offline');
      return Response.redirect(location);
    });
    vi.stubGlobal('fetch', fetchSource);
    const response = await serveTextureRequest(
      new Request(
        'https://textures.example.com/manifest/Chipboard001?size=2048&format=author-defaults-v3'
      ),
      ['manifest', 'Chipboard001']
    );
    const manifest = await response.json();
    expect(manifest.directUrl).toBe(allowed ? location : undefined);
    expect(manifest.url).toBe(
      'https://textures.example.com/archive/Chipboard001?size=2048&format=original-v2'
    );
    expect(fetchSource).toHaveBeenCalledWith(
      'https://ambientcg.com/get?file=Chipboard001_2K-PNG.zip',
      expect.objectContaining({ method: 'HEAD', redirect: 'manual' })
    );
  });
  it('写实素材按预览和下载尺寸读取作者对应的素材包', async () => {
    expect(await textureSourceManifest('WoodFloor051', 1024)).toMatchObject({
      kind: 'archive',
      url: expect.stringContaining('_1K-PNG.zip'),
    });
    expect(await textureSourceManifest('external-Wood049', 2048)).toMatchObject(
      {
        kind: 'archive',
        url: expect.stringContaining('_2K-PNG.zip'),
      }
    );
  });
  it('拒绝传入任意外部网址作为素材', async () => {
    await expect(
      textureSourceManifest('https://example.com/private', 1024)
    ).rejects.toThrow('Unknown material source');
  });
  it('风格化素材保留原作者配套图和光滑度信息', async () => {
    const manifest = await textureSourceManifest(
      'VoxelChiseledSandstone',
      1024
    );
    expect(manifest.kind).toBe('images');
    if (manifest.kind !== 'images') throw new Error('应该读取配套图片');
    expect(manifest.channels.roughness?.encoding).toBe('smoothness');
    expect(manifest.channels.color?.url).toContain('github');
  });
  it('清单中的大文件链接指向独立取图服务', async () => {
    const fetchSource = vi.fn();
    vi.stubGlobal('fetch', fetchSource);
    const response = await serveTextureRequest(
      new Request(
        'https://textures.example.com/manifest/WoodFloor051?size=2048'
      ),
      ['manifest', 'WoodFloor051']
    );
    expect(await response.json()).toEqual({
      kind: 'archive',
      url: 'https://textures.example.com/archive/WoodFloor051?size=2048&format=original-v2',
    });
    expect(fetchSource).not.toHaveBeenCalled();
    expect(response.headers.get('access-control-allow-origin')).toBe('*');
  });
  it('本地检查时清单链接保留本地接口路径', async () => {
    const response = await serveTextureRequest(
      new Request(
        'http://localhost:3000/api/texture-source/manifest/WoodFloor051'
      ),
      ['manifest', 'WoodFloor051']
    );
    expect((await response.json()).url).toBe(
      'http://localhost:3000/api/texture-source/archive/WoodFloor051?size=1024&format=original-v2'
    );
  });
  it('ShareTextures 素材清单确实将请求尺寸传给来源，不固定取最高档', async () => {
    expect(
      await textureSourceManifest('external-st_stone_wall_16', 2048)
    ).toMatchObject({
      kind: 'archive',
      url: 'https://files.sharetextures.com/file/Share-Textures/stonewall_16-2K.zip',
    });
  });
  it('CGBookcase 同样按请求取 1K 或 2K，而不是清单中的最高档', async () => {
    expect(
      await textureSourceManifest('external-cg_paving_12', 2048)
    ).toMatchObject({
      kind: 'archive',
      url: 'https://cgbookcase-volume.b-cdn.net/t/Paving12_1K.zip',
    });
    expect(
      await textureSourceManifest('external-cg_red_rock_05', 2048)
    ).toMatchObject({
      kind: 'archive',
      url: expect.stringContaining('_2K.zip'),
    });
  });
  it('代理不会在浏览器的 90 秒取图上限之前截断原文件', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('图片')));
    const response = await serveTextureRequest(
      new Request('https://textures.example.com/archive/WoodFloor051'),
      ['archive', 'WoodFloor051']
    );
    expect(await response.text()).toBe('图片');
    expect(timeout).toHaveBeenCalledWith(90000);
    timeout.mockRestore();
  });
  it('直接传输上游文件流，不读取整个素材包到服务器内存', async () => {
    const upstream = new Response('素材包', {
      headers: { 'Content-Type': 'application/zip', 'Content-Length': '9' },
    });
    const readAll = vi.spyOn(upstream, 'arrayBuffer');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(upstream));
    const response = await serveTextureRequest(
      new Request('https://textures.example.com/archive/WoodFloor051'),
      ['archive', 'WoodFloor051']
    );
    expect(response.body).toBe(upstream.body);
    expect(response.headers.get('x-texture-bytes')).toBe('9');
    expect(await response.text()).toBe('素材包');
    expect(readAll).not.toHaveBeenCalled();
  });
  it('上游返回网页时明确报错，避免把网页当图片解码', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response('<html>拒绝访问</html>', {
          headers: { 'Content-Type': 'text/html' },
        })
      )
    );
    const response = await serveTextureRequest(
      new Request('https://textures.example.com/archive/WoodFloor051'),
      ['archive', 'WoodFloor051']
    );
    expect(response.status).toBe(502);
  });
  it('浏览器解压只选择需要的通道，跳过系统文件及相反法线格式', () => {
    expect(archiveTextureChannel('Wood_2K-JPG_NormalGL.jpg')).toBe('normal');
    expect(archiveTextureChannel('Wood_2K-JPG_NormalDX.jpg')).toBeUndefined();
    expect(archiveTextureChannel('__MACOSX/Wood_Color.jpg')).toBeUndefined();
    expect(archiveTextureChannel('Wood_Displacement.png')).toBe('height');
  });
});
