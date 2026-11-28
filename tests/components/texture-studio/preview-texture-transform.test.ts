import { setPreviewTextureTransform } from '@/components/texture-studio/preview-texture-transform';
import { Matrix3, Vector2 } from 'three';
import { expect, it } from 'vitest';

it('缩放、旋转和变体只改变模型读取原图的位置', () => {
  const matrix = new Matrix3();
  const pattern = { repeats: 0.5, rotation: 0, seed: 1 } as const;
  const size = 1024;
  const offsetX = (256 + 73) / size;
  const offsetY = (256 + 137) / size;
  const point = new Vector2(0.25, 0.75);

  setPreviewTextureTransform(matrix, pattern, size, false);
  const unrotated = point.clone().applyMatrix3(matrix);
  expect(unrotated.x).toBeCloseTo(offsetX + 0.125);
  expect(unrotated.y).toBeCloseTo(1 - offsetY - 0.125);

  setPreviewTextureTransform(matrix, { ...pattern, rotation: 90 }, size, false);
  const rotated = point.clone().applyMatrix3(matrix);
  expect(rotated.x).toBeCloseTo(1 - unrotated.y);
  expect(rotated.y).toBeCloseTo(unrotated.x);
});

it('长方形贴图在两个方向使用相同的像素密度', () => {
  const matrix = new Matrix3();
  for (const rotation of [0, 90] as const) {
    setPreviewTextureTransform(
      matrix,
      { repeats: 1, rotation, seed: 0 },
      2048,
      false,
      1339
    );
    const origin = new Vector2().applyMatrix3(matrix);
    const horizontal = new Vector2(1, 0).applyMatrix3(matrix).sub(origin);
    const vertical = new Vector2(0, 1).applyMatrix3(matrix).sub(origin);
    const pixels = new Vector2(2048, 1339);
    expect(horizontal.multiply(pixels).length()).toBeCloseTo(2048);
    expect(vertical.multiply(pixels).length()).toBeCloseTo(2048);
  }
});

it('180 和 270 度在带偏移与重复的纹理上保持正确旋转中心', () => {
  const matrix = new Matrix3();
  const pattern = { repeats: 2, seed: 17, rotation: 0 as const };
  const point = new Vector2(0.23, 0.61);
  setPreviewTextureTransform(matrix, pattern, 1024, false);
  const original = point.clone().applyMatrix3(matrix);
  setPreviewTextureTransform(
    matrix,
    { ...pattern, rotation: 180 },
    1024,
    false
  );
  const halfTurn = point.clone().applyMatrix3(matrix);
  expect(halfTurn.x).toBeCloseTo(1 - original.x);
  expect(halfTurn.y).toBeCloseTo(1 - original.y);
  setPreviewTextureTransform(
    matrix,
    { ...pattern, rotation: 270 },
    1024,
    false
  );
  const threeQuarters = point.clone().applyMatrix3(matrix);
  expect(threeQuarters.x).toBeCloseTo(original.y);
  expect(threeQuarters.y).toBeCloseTo(1 - original.x);
});
