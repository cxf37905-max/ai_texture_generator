import { expect, it } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';
import { createTextureArchive } from '@/lib/textures/export-textures';
import {
  defaultMaterialSettings,
  type TextureResult,
} from '@/lib/textures/material-presets';

it('下载包含来源中的每一张图片，不删减额外图，也不输出作者和来源字段', async () => {
  const image = new Uint8Array(
    Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==',
      'base64'
    )
  );
  const names = [
    'Color.png',
    'NormalGL.png',
    'NormalDX.png',
    'Roughness.png',
    'Height.png',
    'AmbientOcclusion.png',
    'Opacity.png',
    'Emission.png',
    'Anisotropy.png',
    'Displacement.exr',
    'Mask.tiff',
  ];
  const result: TextureResult = {
    size: 2048,
    pixels: {
      color: new Uint8ClampedArray(4),
      normal: new Uint8ClampedArray(4),
      height: new Uint8ClampedArray(4),
      roughness: new Uint8ClampedArray(4),
      metalness: new Uint8ClampedArray(4),
    },
    originalFiles: Object.fromEntries(names.map((name) => [name, image])),
    maps: names.map((name, index) => ({
      id: String(index),
      label: `Source Artist https://example.com/${name}`,
      filename: name,
      image: new Blob([image]),
    })),
  };
  const archive = await createTextureArchive(
    result,
    defaultMaterialSettings('wood'),
    'blender'
  );
  const files = unzipSync(new Uint8Array(await archive.arrayBuffer()));
  const images = Object.values(files).filter((bytes) => bytes[0] === 137);
  expect(images).toHaveLength(names.length);
  for (const bytes of images)
    expect(bytes).toEqual(image);
  const metadata = JSON.parse(strFromU8(files['material.json']));
  expect(Object.keys(files).some((name) => name.endsWith('.exr'))).toBe(true);
  expect(Object.keys(files).some((name) => name.endsWith('.tiff'))).toBe(true);
  expect(metadata.maps).toHaveLength(names.length);
  expect(metadata).not.toHaveProperty('author');
  expect(metadata).not.toHaveProperty('source');
  expect(strFromU8(files['material.json'])).not.toMatch(
    /Source Artist|example\.com/
  );
  expect(strFromU8(files['README.txt'])).not.toMatch(
    /https?:|Author:|Treleau|Lee Perry/
  );
});
