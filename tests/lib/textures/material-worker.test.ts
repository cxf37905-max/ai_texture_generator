import { afterEach, expect, it, vi } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import { defaultMaterialSettings } from '@/lib/textures/material-presets';
import { readPngRaster, writePngRaster } from '@/lib/textures/png-raster';
import { studioMaterialDefaults } from '@/lib/textures/studio-material-profile';

const readSource = vi.hoisted(() => vi.fn());
const adjustSource = vi.hoisted(() => vi.fn());
vi.mock('@/lib/textures/read-source-material', () => ({
  readSourceMaterial: readSource,
}));
vi.mock('@/lib/textures/transform-material', async (original) => ({
  ...(await original<typeof import('@/lib/textures/transform-material')>()),
  transformMaterial: adjustSource,
}));
vi.mock('@/lib/textures/texture-thumbnail-strip', () => ({
  renderTextureThumbnailStrip: async () => new Blob(),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  vi.resetModules();
});

it('导出把颜色与粗糙度写入图片，铺法和起伏只保存材质设置', async () => {
  const values = [20, 40, 60, 80, 100, 120];
  const pixels = new Uint8ClampedArray(
    values.flatMap((value) => [value, value, value, 255])
  );
  const bytes = writePngRaster({
    width: 3,
    height: 2,
    bitDepth: 8,
    colorType: 6,
    channels: 4,
    pixels: new Uint8Array(pixels),
    chunks: [],
  });
  const heightPixels = new Uint8ClampedArray([
    31, 31, 31, 255, 62, 62, 62, 255,
  ]);
  const heightBytes = writePngRaster({
    width: 2,
    height: 1,
    bitDepth: 8,
    colorType: 6,
    channels: 4,
    pixels: new Uint8Array(heightPixels),
    chunks: [],
  });
  const channels = [
    'color',
    'height',
    'normal',
    'roughness',
    'metalness',
  ] as const;
  const maps = channels.map((channel) => ({
    id: channel,
    label: channel,
    filename: `${channel}.png`,
    channel,
    image: new Blob([
      new Uint8Array(channel === 'height' ? heightBytes : bytes),
    ]),
  }));
  readSource.mockResolvedValue({
    size: 3,
    height: 2,
    channelDimensions: { height: { width: 2, height: 1 } },
    pixels: Object.fromEntries(
      channels.map((channel) => [
        channel,
        channel === 'height' ? heightPixels : pixels,
      ])
    ),
    files: Object.fromEntries(
      maps.map((map) => [
        map.filename,
        map.channel === 'height' ? heightBytes : bytes,
      ])
    ),
    maps,
  });
  const originalTransform = await vi.importActual<
    typeof import('@/lib/textures/transform-material')
  >('@/lib/textures/transform-material');
  adjustSource.mockImplementation(originalTransform.transformMaterial);
  const postMessage = vi.fn();
  const worker = {
    postMessage,
    onmessage: undefined as ((event: unknown) => Promise<void>) | undefined,
  };
  vi.stubGlobal('self', worker);
  await import('@/lib/textures/material.worker');
  const baseline = studioMaterialDefaults('wood');
  for (const roughness of [baseline.roughness, 0.2, 0.8]) {
    const last = roughness === 0.8;
    const relief =
      roughness === baseline.roughness ? baseline.relief : baseline.relief * 2;
    await worker.onmessage!({
      data: {
        id: roughness,
        type: 'export',
        target: 'textures',
        size: 3,
        settings: {
          ...baseline,
          roughness,
          relief,
          ...(last && {
            tint: '#aa0000',
            tintStrength: 0.5,
            repeats: baseline.repeats * 2,
            seed: 7,
          }),
        },
        assetRoot: 'https://textures.invalid/',
      },
    });
    const { result, error } = postMessage.mock.lastCall![0];
    expect(error).toBeUndefined();
    const archive = unzipSync(new Uint8Array(await result.arrayBuffer()));
    const height = archive['Texture_02_height.png'];
    const metadata = JSON.parse(strFromU8(archive['material.json']));
    expect(metadata.renderSettings.displacement.scale).toBeCloseTo(
      0.015 * (relief / baseline.relief)
    );
    expect(metadata.adjustments.values.roughness).toBe(roughness);
    expect(metadata.renderSettings.normalStrength).toBe(1);
    expect(height).toEqual(heightBytes);
    const raster = readPngRaster(height);
    expect([raster.width, raster.height]).toEqual([2, 1]);
    const roughnessImage = archive['Texture_04_roughness.png'];
    if (roughness === baseline.roughness) expect(roughnessImage).toEqual(bytes);
    else if (!last) {
      const adjusted = readPngRaster(roughnessImage);
      expect([adjusted.width, adjusted.height]).toEqual([3, 2]);
      expect(adjusted.pixels[4]).toBe(
        Math.round((40 * roughness) / baseline.roughness)
      );
    }
    if (last) {
      expect(metadata.adjustments.values).toMatchObject({
        tint: '#aa0000',
        tintStrength: 0.5,
        repeats: 2,
        variationSeed: 7,
      });
      const adjustedColor = readPngRaster(archive['Texture_01_color.png']);
      expect([adjustedColor.width, adjustedColor.height]).toEqual([3, 2]);
      expect([...adjustedColor.pixels.subarray(0, 4)]).toEqual([
        20, 10, 10, 255,
      ]);
      expect(readPngRaster(roughnessImage).pixels[0]).toBe(
        Math.round(
          20 +
            ((255 - 20) * (roughness - baseline.roughness)) /
              (1 - baseline.roughness)
        )
      );
    }
  }
  const enhanced = {
    ...baseline,
    brightness: 0.3,
    saturation: 1.5,
    detailStrength: 10,
    relief: 6,
    rotation: 270 as const,
  };
  await worker.onmessage!({
    data: {
      id: 99,
      type: 'export',
      target: 'textures',
      size: 3,
      settings: enhanced,
      previewShape: 'clothing',
      assetRoot: 'https://textures.invalid/',
    },
  });
  const enhancedResult = postMessage.mock.lastCall![0];
  expect(enhancedResult.error).toBeUndefined();
  const enhancedArchive = unzipSync(
    new Uint8Array(await enhancedResult.result.arrayBuffer())
  );
  const enhancedMetadata = JSON.parse(
    strFromU8(enhancedArchive['material.json'])
  );
  expect(enhancedMetadata.adjustments.values).toMatchObject({
    brightness: 0.3,
    saturation: 1.5,
    surfaceDetail: 10,
    rotationDegrees: 270,
  });
  expect(enhancedMetadata.renderSettings.normalStrength).toBe(1);
  expect(enhancedMetadata.renderSettings.displacement.scale).toBeCloseTo(0.15);
  expect(enhancedMetadata.imageDimensions).toEqual({ width: 3, height: 2 });
  const enhancedImage = readPngRaster(enhancedArchive['Texture_01_color.png']);
  expect([enhancedImage.width, enhancedImage.height]).toEqual([3, 2]);
  expect(enhancedArchive['Texture_02_height.png']).toEqual(heightBytes);
  expect(enhancedArchive['Texture_05_metalness.png']).toEqual(bytes);
  expect(enhancedMetadata.renderSettings.textureMapping.rotationDegrees).toBe(
    270
  );

  adjustSource.mockClear();
  await worker.onmessage!({
    data: {
      id: 100,
      type: 'export',
      target: 'textures',
      size: 3,
      settings: {
        ...baseline,
        repeats: 6,
        rotation: 90,
        seed: 17,
        relief: baseline.relief * 3,
      },
      assetRoot: 'https://textures.invalid/',
    },
  });
  const mappingOnly = postMessage.mock.lastCall![0];
  expect(mappingOnly.error).toBeUndefined();
  const mappingArchive = unzipSync(
    new Uint8Array(await mappingOnly.result.arrayBuffer())
  );
  for (const [index, channel] of channels.entries()) {
    expect(mappingArchive[`Texture_0${index + 1}_${channel}.png`]).toEqual(
      channel === 'height' ? heightBytes : bytes
    );
  }
  expect(adjustSource).not.toHaveBeenCalled();
  const mappingMetadata = JSON.parse(
    strFromU8(mappingArchive['material.json'])
  );
  expect(mappingMetadata.adjustments.bakedIntoImages).toBe(false);
  expect(mappingMetadata.renderSettings.textureMapping.rotationDegrees).toBe(
    90
  );
  expect(mappingMetadata.adjustments.materialOnlyAdjustments).toContain(
    'repeats'
  );
});

it.each([
  1, 2048,
])('默认预览不调用调整算法，并独立缓存首屏需要的原图：%s', async (size) => {
  const pixels = {
    color: new Uint8ClampedArray([25, 75, 125, 255]),
    normal: new Uint8ClampedArray([100, 101, 220, 255]),
    height: new Uint8ClampedArray([40, 40, 40, 255]),
    roughness: new Uint8ClampedArray([150, 150, 150, 255]),
    metalness: new Uint8ClampedArray([0, 0, 0, 255]),
    occlusion: new Uint8ClampedArray([65, 65, 65, 255]),
  };
  const image = new Blob(['原始高度图片']);
  const maps = [
    {
      id: 'height',
      channel: 'height',
      label: 'Height',
      filename: 'Height.png',
      image,
    },
  ];
  const precisionHeight = new Float32Array([1001 / 65535]);
  readSource.mockResolvedValue({
    size: 1,
    pixels,
    maps,
    files: {},
    precisionHeight,
    authorSettings: {
      displacement: { scale: 0.4, midlevel: 0.2 },
      normalStrength: 3,
    },
  });
  const postMessage = vi.fn();
  const worker = {
    postMessage,
    onmessage: undefined as ((event: unknown) => Promise<void>) | undefined,
  };
  vi.stubGlobal('self', worker);
  await import('@/lib/textures/material.worker');
  await worker.onmessage!({
    data: {
      id: 1,
      type: 'preview',
      size,
      settings: studioMaterialDefaults('wood'),
      assetRoot: 'https://textures.invalid/',
    },
  });
  expect(adjustSource).not.toHaveBeenCalled();
  const { result, error } = postMessage.mock.calls[0][0];
  expect(error).toBeUndefined();
  expect(result.renderSettings.displacement.scale).toBeCloseTo(0.015, 10);
  expect(result.renderSettings.displacement.midlevel).toBe(0.5);
  expect(result.renderSettings.normalStrength).toBe(1);
  expect(result.originalPreview.maps).toBe(maps);
  expect(result.originalPreview.maps[0].image).toBe(image);
  expect(result.originalPreview.pixels.roughness).toBe(pixels.roughness);
  if (size === 2048) {
    expect(result.thumbnailStrip).toBeUndefined();
    await worker.onmessage!({
      data: { id: 4, type: 'thumbnails', maps, size },
    });
    expect(postMessage).toHaveBeenLastCalledWith({
      id: 4,
      result: expect.any(Blob),
    });
    expect(readSource).toHaveBeenCalledTimes(1);
  } else {
    expect(result.thumbnailStrip).toBeInstanceOf(Blob);
  }

  adjustSource.mockImplementation(() => {
    throw new Error('测试调整失败');
  });
  for (const id of [2, 3]) {
    await worker.onmessage!({
      data: {
        id,
        type: 'map',
        channel: 'height',
        tiled: false,
        size,
        settings: { ...defaultMaterialSettings('wood'), repeats: 4 },
        assetRoot: 'https://textures.invalid/',
      },
    });
    expect(postMessage).toHaveBeenLastCalledWith({ id, error: '测试调整失败' });
  }
  expect(readSource).toHaveBeenCalledTimes(size === 2048 ? 2 : 1);
  expect(readSource).toHaveBeenNthCalledWith(
    1,
    'WoodFloor051',
    size,
    false,
    'https://textures.invalid/',
    size === 2048,
    undefined,
    expect.any(Function)
  );
  expect(readSource).toHaveBeenLastCalledWith(
    'WoodFloor051',
    size,
    false,
    'https://textures.invalid/',
    false,
    undefined,
    expect.any(Function)
  );
});
