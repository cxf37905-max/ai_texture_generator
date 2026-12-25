import { afterEach, expect, it, vi } from 'vitest';
import { readSourceMaterial } from '@/lib/textures/read-source-material';

it('AI 私有贴图的站内地址在 blob 工作线程中补成网站地址', async () => {
  vi.stubGlobal('location', { origin: 'https://app.invalid' });
  const fetchFile = vi
    .fn()
    .mockRejectedValue(new Error('测试在读取文件后结束'));
  vi.stubGlobal('fetch', fetchFile);
  await expect(
    readSourceMaterial(
      'external-ai_test',
      2048,
      false,
      'https://source.invalid/',
      false,
      {
        kind: 'images',
        channels: {},
        files: [
          {
            name: 'Material_BaseColor.png',
            url: '/api/texture-generation/test/maps/color',
          },
        ],
      }
    )
  ).rejects.toThrow('测试在读取文件后结束');
  expect(fetchFile).toHaveBeenCalledWith(
    'https://app.invalid/api/texture-generation/test/maps/color',
    expect.anything()
  );
});
import { writePngRaster } from '@/lib/textures/png-raster';
import { defaultMaterialManifest } from '@/lib/textures/default-material-source';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('贴图持续下载超过两分钟不会中断，停滞后才取消请求', async () => {
  vi.useFakeTimers();
  let stream!: ReadableStreamDefaultController<Uint8Array>;
  vi.stubGlobal('fetch', async (_url: string, { signal }: RequestInit) => {
    return new Response(
      new ReadableStream<Uint8Array>({
        start(controller) {
          stream = controller;
          signal?.addEventListener('abort', () =>
            controller.error(new Error('下载停滞'))
          );
        },
      }),
      { headers: { 'X-Texture-Bytes': '100' } }
    );
  });
  const progress = vi.fn();
  const pending = readSourceMaterial(
    'external-test',
    2048,
    false,
    'https://source.invalid/',
    false,
    {
      kind: 'images',
      channels: {},
      files: [{ name: 'Color.png', url: 'https://source.invalid/Color.png' }],
    },
    progress
  );
  const stopped = expect(pending).rejects.toThrow('下载停滞');
  for (let i = 0; i < 5; i++) {
    await vi.advanceTimersByTimeAsync(30000);
    stream.enqueue(new Uint8Array(16));
  }
  await vi.advanceTimersByTimeAsync(44000);
  expect(progress.mock.calls.map(([percent]) => percent)).toEqual([
    null,
    0,
    16,
    32,
    48,
    64,
    80,
  ]);
  await vi.advanceTimersByTimeAsync(1000);
  await stopped;
});

it.each([
  [
    'WoodFloor051',
    1024,
    'https://source.invalid/manifest/WoodFloor051?size=1024&format=author-defaults-v3',
  ],
  [
    'external-WoodFloor051',
    2048,
    'https://source.invalid/manifest/external-WoodFloor051?size=2048&format=author-defaults-v3',
  ],
  [
    'Bricks001',
    2048,
    'https://source.invalid/manifest/Bricks001?size=2048&format=author-defaults-v3',
  ],
])('其他材质和分辨率沿用原来的素材服务：%s %s', async (asset, size, expectedUrl) => {
  vi.stubGlobal('location', { origin: 'https://app.invalid' });
  const fetchFile = vi.fn(async () => new Response(null, { status: 503 }));
  vi.stubGlobal('fetch', fetchFile);
  await expect(
    readSourceMaterial(asset, size, false, 'https://source.invalid/')
  ).rejects.toThrow('Material file request failed (503).');
  expect(fetchFile).toHaveBeenCalledTimes(1);
  expect(fetchFile).toHaveBeenCalledWith(expectedUrl, expect.any(Object));
});

it.each([
  { preview: true, size: 1024 },
  { preview: true, size: 2048 },
  { preview: false, size: 2048 },
])('默认木纹直读原图，尺寸 $size，预览模式为 $preview', async ({
  preview,
  size,
}) => {
  vi.stubGlobal('location', { origin: 'https://app.invalid' });
  const png = writePngRaster({
    width: 1,
    height: 1,
    channels: 1,
    bitDepth: 8,
    colorType: 0,
    pixels: new Uint8Array([128]),
    chunks: [],
  });
  vi.stubGlobal('createImageBitmap', async () => ({
    width: 1,
    height: 1,
    close() {},
  }));
  vi.stubGlobal(
    'OffscreenCanvas',
    class {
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
  const fetchFile = vi.fn(
    async (_url: string) => new Response(new Uint8Array(png))
  );
  vi.stubGlobal('fetch', fetchFile);
  const source = await readSourceMaterial(
    'WoodFloor051',
    size,
    false,
    'https://source.invalid/',
    preview
  );
  expect(fetchFile).toHaveBeenCalledTimes(preview ? 5 : 7);
  const manifest = defaultMaterialManifest(
    'https://app.invalid',
    preview,
    size
  );
  if (manifest.kind !== 'images') throw new Error('默认材质应为独立原图');
  expect(fetchFile.mock.calls.map((call) => call[0])).toEqual(
    manifest.files!.map((file) => file.url)
  );
  expect(source.maps.find((map) => map.channel === 'normal')?.filename).toBe(
    `WoodFloor051_${size === 1024 ? '1K' : '2K'}-PNG_NormalGL.png`
  );
  expect(Object.keys(source.pixels).sort()).toEqual([
    'color',
    'height',
    'normal',
    'occlusion',
    'roughness',
  ]);
  expect(
    Object.values(source.files).every((bytes) =>
      bytes.every((value, index) => value === png[index])
    )
  ).toBe(true);
  if (!preview) {
    expect(
      source.maps.find((map) => map.filename === 'WoodFloor051.png')
    ).toMatchObject({ label: 'Reference image', channel: undefined });
    expect(source.files['WoodFloor051_2K-PNG_NormalDX.png']).toEqual(png);
  }
});

it('取图时使用本站已存的作者数值，并保留原有贴图读取方式', async () => {
  const bitmap = vi.fn(async () => ({ width: 1, height: 1, close: () => {} }));
  const drawImage = vi.fn();
  vi.stubGlobal('createImageBitmap', bitmap);
  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      width = 1;
      height = 1;
      getContext() {
        return {
          imageSmoothingEnabled: false,
          drawImage,
          getImageData: () => ({
            data: new Uint8ClampedArray([100, 100, 100, 255]),
          }),
        };
      }
    }
  );
  const fetchImages = vi.fn(async (url: URL | string) =>
    String(url).includes('manifest/')
      ? Response.json({
          kind: 'images',
          settingsFile: { url: 'https://source.invalid/author.blend' },
          files: ['Color', 'NormalGL', 'Displacement', 'Glossiness'].map(
            (type) => ({
              name: `Sample_${type}.png`,
              url: `https://images.invalid/${type}`,
            })
          ),
        })
      : new Response(new Uint8Array([1, 2, 3]))
  );
  vi.stubGlobal('fetch', fetchImages);
  const source = await readSourceMaterial(
    'external-WoodFloor051',
    1,
    false,
    'https://source.invalid/'
  );
  expect(source.authorSettings).toEqual({
    displacement: { scale: 0.01, midlevel: 0.5 },
    normalStrength: 1,
  });
  expect(fetchImages).toHaveBeenCalledTimes(5);
  expect(source.pixels.roughness).toEqual(
    new Uint8ClampedArray([155, 155, 155, 255])
  );
  expect(source.pixels.height).toEqual(
    new Uint8ClampedArray([100, 100, 100, 255])
  );
  expect(drawImage).toHaveBeenCalledTimes(4);
  expect(
    drawImage.mock.calls.every((call) => call.slice(1).join(',') === '0,0')
  ).toBe(true);
  expect(
    bitmap.mock.calls.map(
      (call) =>
        (call as unknown as [Blob, ImageBitmapOptions])[1].colorSpaceConversion
    )
  ).toEqual([
    'none',
    'none',
    'none',
    'none',
    'default',
    'none',
    'none',
    'none',
  ]);
});

it('颜色和高度可以使用不同分辨率，缺少其余通道时保留已有原图', async () => {
  const png = (width: number, height: number) =>
    writePngRaster({
      width,
      height,
      channels: 1,
      bitDepth: 8,
      colorType: 0,
      pixels: new Uint8Array(width * height).fill(128),
      chunks: [],
    });
  const color = png(4, 2);
  const height = png(2, 1);
  vi.stubGlobal('createImageBitmap', async (blob: Blob) => {
    const header = new DataView(await blob.arrayBuffer());
    return {
      width: header.getUint32(16),
      height: header.getUint32(20),
      close() {},
    };
  });
  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      getContext() {
        return {
          drawImage() {},
          getImageData: (_x: number, _y: number, w: number, h: number) => ({
            data: new Uint8ClampedArray(w * h * 4),
          }),
        };
      }
    }
  );
  vi.stubGlobal('fetch', async (url: string | URL) =>
    String(url).includes('manifest/')
      ? Response.json({
          kind: 'images',
          files: [
            { name: 'Sample_Color.png', url: 'https://images.invalid/color' },
            { name: 'Sample_Height.png', url: 'https://images.invalid/height' },
          ],
        })
      : new Response(
          new Uint8Array(String(url).endsWith('/color') ? color : height)
        )
  );
  const source = await readSourceMaterial(
    'external-Sample',
    1024,
    true,
    'https://source.invalid/'
  );
  expect(source.channelDimensions).toEqual({
    color: { width: 4, height: 2 },
    height: { width: 2, height: 1 },
  });
  expect(Object.keys(source.pixels)).toEqual(['color', 'height']);
  expect(source.pixels.height).toHaveLength(8);
  expect(source.files['Sample_Height.png']).toEqual(height);
});

it('保留两张原图，并优先使用作者实际接到粗糙度的旧版高光图', async () => {
  vi.stubGlobal('createImageBitmap', async () => ({
    width: 1,
    height: 1,
    close() {},
  }));
  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      getContext() {
        return {
          drawImage() {},
          getImageData: () => ({ data: new Uint8ClampedArray([0, 0, 0, 255]) }),
        };
      }
    }
  );
  const files = ['diff', 'nor_gl', 'disp', 'rough', 'spec'].map((key) => ({
    name: `brown_mud_03_${key}_2k.png`,
    url: `https://images.invalid/${key}`,
  }));
  vi.stubGlobal('fetch', async (url: string | URL) =>
    String(url).includes('manifest/')
      ? Response.json({ kind: 'images', files })
      : new Response(new Uint8Array([1, 2, 3]))
  );
  const source = await readSourceMaterial(
    'external-ph_brown_mud_03',
    1,
    false,
    'https://source.invalid/'
  );
  expect(source.maps.find((map) => map.channel === 'roughness')?.filename).toBe(
    'brown_mud_03_spec_2k.png'
  );
  expect(
    source.maps.find((map) => map.filename === 'brown_mud_03_rough_2k.png')
      ?.channel
  ).toBeUndefined();
  expect(Object.keys(source.files)).toHaveLength(files.length);
});
