import { expect, it } from 'vitest';
import { anisotropyPixels } from '@/lib/textures/surface-effect-pixels';
import { hardcodedMetalPixels } from '@/lib/textures/hardcoded-metal';

it('拉丝方向转动时，反光方向跟着转动，原图保持不变', () => {
  const strength = new Uint8ClampedArray([180, 180, 180, 255]);
  const rotation = new Uint8ClampedArray([64, 64, 64, 255]);
  expect(anisotropyPixels(strength)).toEqual(
    new Uint8ClampedArray([255, 128, 180, 255])
  );
  const rotated = anisotropyPixels(strength, rotation);
  expect(rotated[0]).toBeCloseTo(127, 0);
  expect(rotated[1]).toBe(255);
  expect(rotated[2]).toBe(180);
  expect(strength).toEqual(new Uint8ClampedArray([180, 180, 180, 255]));
  expect(() => anisotropyPixels(strength, new Uint8ClampedArray(8))).toThrow(
    'different dimensions'
  );
});

it('像素材质的金属编号只改变金属区域，不把普通表面变成金属', () => {
  const color = new Uint8ClampedArray([255, 255, 255, 255, 255, 255, 255, 255]);
  const result = hardcodedMetalPixels(
    new Uint8ClampedArray([0, 0, 0, 255, 230, 230, 230, 255]),
    color
  );
  expect(result.metalness).toEqual(
    new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255])
  );
  expect(result.specular[0]).toBeCloseTo(56, 0);
  expect(result.specular[4]).toBeGreaterThan(180);
  expect(color[0]).toBe(255);
});
