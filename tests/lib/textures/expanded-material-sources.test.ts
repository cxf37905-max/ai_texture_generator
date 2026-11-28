import { afterEach, expect, it, vi } from 'vitest';
import { zipSync } from 'fflate';
import textureCan from '@/lib/textures/catalog/texturecan-origins.json';
import lazyTextures from '@/lib/textures/catalog/lazytextures-origins.json';
import catalog from '@/lib/textures/catalog/materials.json';
import { identifyMaterialMap } from '@/lib/textures/source-material-maps';
import { readSourceMaterial } from '@/lib/textures/read-source-material';
import { writePngRaster } from '@/lib/textures/png-raster';
import { serveTextureRequest } from '@/lib/textures/texture-proxy';
import {
  resolveTextureSourceManifest,
  textureSourceThumbnail,
} from '@/lib/textures/texture-source-manifest';

afterEach(() => vi.unstubAllGlobals());

it('TextureCan 逐款接入原站完整图片包，并跳过已经内置的三款', async () => {
  for (const material of textureCan.materials) {
    const asset = `external-tc_${material.slug}`;
    const manifest = await resolveTextureSourceManifest(asset, 2048);
    expect(manifest).toMatchObject({ kind: 'archive', url: material.url });
    expect(new URL(material.url).hostname).toBe('www.texturecan.com');
    const channels = new Set(
      material.files.map((file) => identifyMaterialMap(file).channel)
    );
    for (const role of ['color', 'normal', 'height', 'roughness'] as const)
      expect(channels.has(role), `${asset} 缺少 ${role}`).toBe(true);
    expect(textureSourceThumbnail(asset)).toBe(material.thumbnail);
    expect(catalog.some((entry) => entry.asset === asset)).toBe(
      ![574, 610, 114].includes(material.pageId)
    );
  }
});

it('LazyTextures 保留全部原图文件及实际通道，不接入无法读取的格式', async () => {
  for (const material of lazyTextures.materials) {
    const asset = `external-lt_${material.name.replaceAll(/[^A-Za-z0-9_]/g, '_')}`;
    const manifest = await resolveTextureSourceManifest(asset, 2048);
    if (manifest.kind !== 'images') throw new Error(`${asset} 应为原图清单`);
    expect(manifest.files).toEqual(material.files);
    for (const role of ['color', 'normal', 'height', 'roughness'] as const)
      expect(manifest.channels[role]?.url).toBeTruthy();
    for (const file of material.files) {
      expect(file.name).toMatch(/\.(png|jpe?g|webp)$/i);
      expect(new URL(file.url).origin).toBe('https://lazytextures.net:3000');
    }
    expect(catalog.some((entry) => entry.asset === asset)).toBe(true);
  }
});

it('新来源的清单通过现有接口取图，并拒绝未知素材', async () => {
  const asset = 'external-lt_Ailenstone01';
  const response = await serveTextureRequest(
    new Request(`https://source.example/manifest/${asset}?size=2048`),
    ['manifest', asset]
  );
  const manifest = await response.json();
  expect(response.status).toBe(200);
  expect(manifest.files[0].url).toBe(
    `https://source.example/file-0/${asset}?size=2048&format=original-v2`
  );
  await expect(
    resolveTextureSourceManifest('external-tc_missing', 2048)
  ).rejects.toThrow('Unknown TextureCan');
  await expect(
    resolveTextureSourceManifest('external-lt_missing', 2048)
  ).rejects.toThrow('Unknown LazyTextures');
});

it.each([
  undefined,
  '2k/face/',
])('TextureCan 选用 OpenGL，并在多套同名图的包中只读取所选那套：%s', async (pathPrefix) => {
  const png = writePngRaster({
    width: 1,
    height: 1,
    channels: 1,
    bitDepth: 8,
    colorType: 0,
    pixels: new Uint8Array([128]),
    chunks: [],
  });
  const filenames = [
    'color',
    'normal_directx',
    'normal_opengl',
    'height',
    'roughness',
  ].map((role) => `bricks_0001_${role}_2k.png`);
  const archive = zipSync(
    Object.fromEntries(
      (pathPrefix ? ['2k/face/', '2k/edge/'] : ['']).flatMap((prefix) =>
        filenames.map((name) => [prefix + name, png])
      )
    )
  );
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string | URL) =>
      String(url).includes('/manifest/')
        ? Response.json({
            kind: 'archive',
            url: 'https://source.example/archive/test',
            ...(pathPrefix && { pathPrefix }),
          })
        : new Response(new Uint8Array(archive))
    )
  );
  vi.stubGlobal('createImageBitmap', async () => ({
    width: 1,
    height: 1,
    close() {},
  }));
  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      width = 1;
      height = 1;
      getContext() {
        return {
          drawImage() {},
          getImageData: () => ({
            data: new Uint8ClampedArray([128, 128, 128, 255]),
          }),
        };
      }
    }
  );
  const source = await readSourceMaterial(
    'external-tc_bricks_0001',
    2048,
    false,
    'https://source.example/'
  );
  expect(source.maps.find((map) => map.channel === 'normal')?.filename).toBe(
    'bricks_0001_normal_opengl_2k.png'
  );
  expect(Object.keys(source.files).sort()).toEqual([...filenames].sort());
});
