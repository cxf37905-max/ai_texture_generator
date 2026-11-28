import { readHeightPng } from '@/lib/textures/read-height-png';
import { defaultMaterialSettings } from '@/lib/textures/material-presets';
import { transformMaterial } from '@/lib/textures/transform-material';
import { expect, it } from 'vitest';

const encodedFilters = [
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACEAAAAAAHTY67AAAAEklEQVR4nGNgfsH8kuFwwP//ABPpBOklaUsAAAAAAElFTkSuQmCC',
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACEAAAAAAHTY67AAAAEklEQVR4nGNkfsHAyHg4wGY9AAydAu1QFrrwAAAAAElFTkSuQmCC',
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACEAAAAAAHTY67AAAAEklEQVR4nGNifsH8kulAxh8xABNUBBa+oCgtAAAAAElFTkSuQmCC',
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACEAAAAAAHTY67AAAAEklEQVR4nGNmfsFUynzozpxkABGVBAbhLoaWAAAAAElFTkSuQmCC',
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACEAAAAAAHTY67AAAAEklEQVR4nGNhfsHAyHIgw2Y9AA0GAwhtpWT6AAAAAElFTkSuQmCC',
];

it.each(encodedFilters)('16位高度的五种过滤方式都保留相邻级别', (encoded) => {
  const heights = readHeightPng(
    new Uint8Array(Buffer.from(encoded, 'base64')),
    2
  )!;
  for (const [index, value] of [1000, 1001, 50000, 65535].entries())
    expect(heights[index]).toBeCloseTo(value / 65535, 7);
  expect(heights[1]).toBeGreaterThan(heights[0]);
});

it('原图高精度经过调整流程后，默认值不会丢失，也不会被8位副本替换', () => {
  const source = {
    color: new Uint8ClampedArray(16).fill(128),
    normal: new Uint8ClampedArray(16).fill(128),
    height: new Uint8ClampedArray(16).fill(128),
    roughness: new Uint8ClampedArray(16).fill(128),
    metalness: new Uint8ClampedArray(16).fill(128),
  };
  const original = new Float32Array([1000 / 65535, 1001 / 65535, 0.55, 0.65]);
  const preview = new Float32Array(4);
  const settings = defaultMaterialSettings('wood');
  transformMaterial(
    source,
    2,
    settings,
    settings.roughness,
    2,
    preview,
    original,
    0.55
  );
  expect(preview).toEqual(original);
  transformMaterial(
    source,
    2,
    { ...settings, relief: settings.relief * 2 },
    settings.roughness,
    2,
    preview,
    original,
    0.55
  );
  expect(preview[1] - preview[0]).toBeCloseTo(
    2 * (original[1] - original[0]),
    7
  );
  expect(preview[2]).toBeCloseTo(0.55, 7);
  expect(preview[3]).toBeCloseTo(0.75, 6);
});
