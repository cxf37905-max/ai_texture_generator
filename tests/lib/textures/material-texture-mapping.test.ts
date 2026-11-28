import { expect, it } from 'vitest';
import { Matrix3, Vector2 } from 'three';
import {
  materialTextureMapping,
  gltfTextureTransform,
} from '@/lib/textures/material-texture-mapping';
import { setPreviewTextureTransform } from '@/components/texture-studio/preview-texture-transform';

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
