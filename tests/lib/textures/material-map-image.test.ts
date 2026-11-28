import { expect, it } from 'vitest';
import { materialMapImage } from '@/lib/textures/material-map-image';
import { defaultMaterialSettings } from '@/lib/textures/material-presets';
import { readPngRaster, writePngRaster } from '@/lib/textures/png-raster';
import type { SourceMaterial } from '@/lib/textures/source-material-maps';

const settings = defaultMaterialSettings('wood');
const color = new Uint8ClampedArray([30, 60, 90, 255, 100, 130, 160, 255]);
const bytes = writePngRaster({
  width: 2,
  height: 1,
  channels: 4,
  bitDepth: 8,
  colorType: 6,
  pixels: new Uint8Array(color),
  chunks: [],
});
const original = new Blob([new Uint8Array(bytes)], { type: 'image/png' });
const source: SourceMaterial = {
  size: 2,
  height: 1,
  pixels: {
    color,
    normal: new Uint8ClampedArray([150, 170, 240, 255, 150, 170, 240, 255]),
  },
  maps: [
    {
      id: 'color',
      channel: 'color',
      filename: 'color.png',
      label: 'Base color',
      image: original,
    },
    {
      id: 'normal',
      channel: 'normal',
      filename: 'normal.png',
      label: 'Normal · OpenGL',
      image: original,
    },
  ],
  files: { 'color.png': bytes, 'normal.png': bytes },
};

it('调整其他通道或外形起伏时，当前颜色预览直接复用原图', async () => {
  expect(
    await materialMapImage(
      source,
      { ...settings, roughness: 0.2, detailStrength: 5, relief: 2 },
      'color',
      settings.roughness
    )
  ).toBe(original);
});

it('颜色预览只重做颜色图片，保留尺寸、透明度及原文件', async () => {
  const image = await materialMapImage(
    source,
    { ...settings, brightness: 0.5 },
    'color',
    settings.roughness
  );
  const raster = readPngRaster(new Uint8Array(await image.arrayBuffer()));
  expect([raster.width, raster.height]).toEqual([2, 1]);
  expect([...raster.pixels.subarray(0, 4)]).toEqual([143, 158, 173, 255]);
  expect(source.maps[0].image).toBe(original);
  expect(source.files['color.png']).toEqual(bytes);
});

it('旋转当前预览时交换长宽，不改写其他原图', async () => {
  const image = await materialMapImage(
    source,
    { ...settings, rotation: 90 },
    'color',
    settings.roughness
  );
  const raster = readPngRaster(new Uint8Array(await image.arrayBuffer()));
  expect([raster.width, raster.height]).toEqual([1, 2]);
  expect(source.maps[1].image).toBe(original);
});

it('法线预览能增强细节，错误的贴图标识明确报错', async () => {
  const image = await materialMapImage(
    source,
    { ...settings, detailStrength: 10 },
    'normal',
    settings.roughness
  );
  const raster = readPngRaster(new Uint8Array(await image.arrayBuffer()));
  expect(raster.pixels[2]).toBeLessThan(source.pixels.normal![2]);
  await expect(
    materialMapImage(source, settings, 'missing-map', settings.roughness)
  ).rejects.toThrow('missing-map');
});
