import { expect, it } from 'vitest';
import { Matrix3, Vector2 } from 'three';
import {
  materialTextureMapping,
  gltfTextureTransform,
} from '@/lib/textures/material-texture-mapping';
import { setPreviewTextureTransform } from '@/components/texture-studio/preview-texture-transform';

it('AI 材质界面1×等于原2×铺法，预览和导出的旋转、位置一致', () => {
  for (const rotation of [0, 90, 180, 270] as const) {
    const logical = {
      material: 'external:ai_test' as const,
      repeats: 1,
      rotation,
      seed: 17,
    };
    const old = { repeats: 2, rotation, seed: 17 };
    expect(materialTextureMapping(logical, 2048, 1339)).toEqual(
      materialTextureMapping(old, 2048, 1339)
    );
    const preview = new Matrix3();
    const previous = new Matrix3();
    setPreviewTextureTransform(preview, logical, 2048, false, 1339);
    setPreviewTextureTransform(previous, old, 2048, false, 1339);
    expect(preview.elements).toEqual(previous.elements);
    expect(logical.repeats).toBe(1);
  }
});

it('AI 滑杆仍使用原来的0.167×至6×，其实际密度成比例变化', () => {
  for (const repeats of [1 / 6, 0.5, 1, 2, 6]) {
    const settings = {
      material: 'external:ai_test' as const,
      repeats,
      rotation: 0 as const,
      seed: 0,
    };
    expect(materialTextureMapping(settings, 1024).scale).toEqual([
      repeats * 2,
      repeats * 2,
    ]);
  }
});

it('从选择生成的素材保持原铺法，包含单片叶子和其他外部材质', () => {
  for (const material of [
    'wood',
    'external:cg_autumn_leaf_01',
    'external:ph_leafy_grass',
  ] as const) {
    const settings = { repeats: 2, rotation: 0 as const, seed: 0 };
    expect(materialTextureMapping({ ...settings, material }, 2048)).toEqual(
      materialTextureMapping(settings, 2048)
    );
  }
});

it('材质铺法与原有预览在长方形图片、变体及四个旋转方向上保持一致', () => {
  for (const rotation of [0, 90, 180, 270] as const) {
    for (const repeats of [0.5, 1, 6]) {
      const settings = { rotation, repeats, seed: 17 };
      const mapping = materialTextureMapping(settings, 2048, 1339);
      const angle = (mapping.rotationDegrees * Math.PI) / 180;
      const matrix = new Matrix3();
      setPreviewTextureTransform(matrix, settings, 2048, false, 1339);
      const gltf = gltfTextureTransform(mapping);
      for (const [u, v] of [
        [0, 0],
        [0.2, 0.7],
        [1, 1],
      ]) {
        const expected = new Vector2(u, v).applyMatrix3(matrix);
        const x = u * mapping.scale[0];
        const y = v * mapping.scale[1];
        expect(
          Math.cos(angle) * x - Math.sin(angle) * y + mapping.offset[0]
        ).toBeCloseTo(expected.x);
        expect(
          Math.sin(angle) * x + Math.cos(angle) * y + mapping.offset[1]
        ).toBeCloseTo(expected.y);
        const gx = u * gltf.scale[0];
        const gy = (1 - v) * gltf.scale[1];
        expect(
          Math.cos(gltf.rotation) * gx -
            Math.sin(gltf.rotation) * gy +
            gltf.offset[0]
        ).toBeCloseTo(expected.x);
        expect(
          Math.sin(gltf.rotation) * gx +
            Math.cos(gltf.rotation) * gy +
            gltf.offset[1]
        ).toBeCloseTo(1 - expected.y);
      }
    }
  }
});
