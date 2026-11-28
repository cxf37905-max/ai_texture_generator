import { expect, it } from 'vitest';
import { showcaseModels } from '@/components/texture-studio/showcase-model-config';
import { materialCategories } from '@/lib/textures/material-categories';
import { previewShapeDepth } from '@/lib/textures/preview-shape-depth';
import preparedModels from '@/lib/textures/catalog/prepared-models.json';

it('地形和石头共用同一款作者模型及其预计算文件', () => {
  expect(materialCategories.find(({ id }) => id === 'terrain')?.shape).toBe(
    materialCategories.find(({ id }) => id === 'stone')?.shape
  );
  expect(showcaseModels['terrain-block']).toEqual(showcaseModels.cube);
  expect(showcaseModels.cube.asset).toBe('namaqualand-boulder-03');
  expect(preparedModels).not.toHaveProperty('terrain-block');
  expect(preparedModels['namaqualand-boulder-03'].current.file).toContain(
    'namaqualand-boulder-03-current-'
  );
});

it('地形改为 75 档起伏基准，保留现有滑杆放大范围', () => {
  expect(previewShapeDepth(1, 1, 'cube', 'terrain')).toBe(0.0375);
  expect(previewShapeDepth(1, 6, 'cube', 'terrain')).toBeCloseTo(0.225);
  expect(previewShapeDepth(1, 0, 'cube', 'terrain')).toBe(0);
});

it('石头和地形切换预览模型后都使用 75 档', () => {
  expect(previewShapeDepth(1, 1, 'sphere', 'terrain')).toBe(0.0375);
  expect(previewShapeDepth(1, 1, 'cube', 'stone')).toBe(0.0375);
  expect(previewShapeDepth(1, 6, 'sphere', 'stone')).toBeCloseTo(0.225);
  expect(previewShapeDepth(0.01, 1, 'terrain-block', 'terrain')).toBe(0.01);
});
