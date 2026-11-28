import { expect, it } from 'vitest';
import { readPngRaster, writePngRaster } from '@/lib/textures/png-raster';
import {
  adjustedMaterialFiles,
  heightSamplesToPng,
  movePngSamples,
} from '@/lib/textures/adjust-material-source';
import { defaultMaterialSettings } from '@/lib/textures/material-presets';
import { readHeightPng } from '@/lib/textures/read-height-png';
import { createTextureArchive } from '@/lib/textures/export-textures';
import { transformMaterial } from '@/lib/textures/transform-material';
import { unzipSync, strFromU8 } from 'fflate';

function grayscale(
  width: number,
  height: number,
  values: number[],
  bitDepth = 8
) {
  const pixels = new Uint8Array((width * height * bitDepth) / 8);
  if (bitDepth === 16)
    values.forEach((v, i) => {
      new DataView(pixels.buffer).setUint16(i * 2, v);
    });
  else pixels.set(values);
  return writePngRaster({
    width,
    height,
    pixels,
    bitDepth,
    channels: 1,
    colorType: 0,
    chunks: [],
  });
}

it('重复和旋转也同步应用到额外合并图，保留16位原始样本', () => {
  const bytes = grayscale(2, 2, [1000, 1001, 3000, 4000], 16);
  const result = movePngSamples(bytes, {
    ...defaultMaterialSettings('wood'),
    rotation: 90,
  });
  expect(Array.from(readHeightPng(result, 2)!)).toEqual(
    Array.from(
      new Float32Array([3000 / 65535, 1000 / 65535, 4000 / 65535, 1001 / 65535])
    )
  );
});
it('调整后的高度文件与预览使用同一精度和同一范围', () => {
  const height = new Float32Array([-0.2, 1001 / 65535, 0.7, 1.2]);
  const bytes = heightSamplesToPng(height, 2);
  expect(readHeightPng(bytes, 2)).toEqual(height);
});

it('放大图案时，预览和额外贴图取同一块中心区域', () => {
  const values = Array.from({ length: 16 }, (_, index) => index);
  const rgba = new Uint8ClampedArray(
    values.flatMap((value) => [value, value, value, 255])
  );
  const settings = { ...defaultMaterialSettings('wood'), repeats: 0.5 };
  const result = transformMaterial(
    {
      color: rgba,
      normal: rgba,
      height: rgba,
      roughness: rgba,
      metalness: rgba,
    },
    4,
    settings,
    settings.roughness
  );
  const exported = readPngRaster(
    movePngSamples(grayscale(4, 4, values), settings)
  ).pixels;
  const expected = [5, 5, 6, 6, 5, 5, 6, 6, 9, 9, 10, 10, 9, 9, 10, 10];
  expect([...exported]).toEqual(expected);
  expect([...result.color].filter((_, index) => index % 4 === 0)).toEqual(
    expected
  );
});
it('只调整颜色不重写高度，下载和预览保留同一套文件', async () => {
  const color = grayscale(1, 1, [50]);
  const heightFile = grayscale(1, 1, [1001], 16);
  const source = {
    size: 1,
    pixels: {} as never,
    files: { 'Color.png': color, 'Height.png': heightFile },
    maps: [
      {
        id: 'color',
        channel: 'color' as const,
        label: 'Base color',
        filename: 'Color.png',
        image: new Blob([color]),
      },
      {
        id: 'height',
        channel: 'height' as const,
        label: 'Height',
        filename: 'Height.png',
        image: new Blob([heightFile]),
      },
    ],
  };
  const settings = { ...defaultMaterialSettings('wood'), tintStrength: 0.5 };
  const pixels = { color: new Uint8ClampedArray([10, 20, 30, 255]) } as never;
  const prepared = await adjustedMaterialFiles(
    source,
    pixels,
    new Float32Array([1001 / 65535]),
    settings,
    defaultMaterialSettings('wood')
  );
  expect(prepared.files['Height.png']).toBe(heightFile);
  const archive = await createTextureArchive(
    { size: 1, pixels, maps: prepared.maps, originalFiles: prepared.files },
    settings,
    'blender'
  );
  const extracted = unzipSync(new Uint8Array(await archive.arrayBuffer()));
  const inventory = JSON.parse(strFromU8(extracted['material.json']));
  expect(
    inventory.maps.map((map: { adjusted: boolean }) => map.adjusted)
  ).toEqual([true, false]);
  expect(strFromU8(extracted['README.txt'])).toContain(
    'Texture_02_height.png — height'
  );
  for (let i = 0; i < prepared.maps.length; i++) {
    expect(readPngRaster(extracted[inventory.maps[i].file]).pixels).toEqual(
      readPngRaster(new Uint8Array(await prepared.maps[i].image.arrayBuffer()))
        .pixels
    );
  }
});
