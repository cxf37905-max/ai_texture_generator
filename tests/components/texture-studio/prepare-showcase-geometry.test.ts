import { type Mesh, MeshBasicMaterial } from 'three';
import { expect, it, vi } from 'vitest';
import type { ModelShape } from '@/lib/textures/material-presets';
import { prepareShowcaseGeometry } from '@/components/texture-studio/prepare-showcase-geometry';
import { loadOpenModel } from '@/components/texture-studio/open-preview-model';

vi.mock('@/components/texture-studio/open-preview-model', async () => {
  const {
    BufferGeometry,
    Float32BufferAttribute,
    Group,
    Mesh,
    MeshBasicMaterial,
  } = await import('three');
  return {
    loadOpenModel: async () => {
      const geometry = new BufferGeometry();
      geometry.setAttribute(
        'position',
        new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3)
      );
      geometry.setAttribute(
        'uv',
        new Float32BufferAttribute([0, 0, 0.016, 0, 0, 0.016], 2)
      );
      geometry.computeVertexNormals();
      const original = new MeshBasicMaterial();
      original.name = 'StorageSurface';
      const mesh = new Mesh(geometry, original);
      const scene = new Group();
      scene.name = 'modular_fort_01_wall_thick_end_01';
      scene.add(mesh);
      return {
        scene,
        meshes: [mesh],
        dispose: () => {
          geometry.dispose();
          original.dispose();
        },
      };
    },
  };
});

const usedShapes: Exclude<ModelShape, 'plane' | 'sphere'>[] = [
  'cube',
  'terrain-block',
  'wall',
  'table',
  'furniture',
  'clothing',
  'armor',
  'creature',
  'props',
  'industrial',
  'tire',
  'packaging',
  'car-seat',
];

it.each(usedShapes)('在用模型均使用精度 500：%s', async (shape) => {
  const material = new MeshBasicMaterial();
  const preview = prepareShowcaseGeometry(
    shape,
    material,
    await loadOpenModel('https://assets.invalid/', 'test')
  );
  const geometry = (preview.model.children[0] as Mesh).geometry;
  const uv = geometry.getAttribute('uv');
  const indices = geometry.index!;
  const precision = 500;
  expect(indices.count).toBeGreaterThan(3);
  for (let triangle = 0; triangle < indices.count; triangle += 3)
    for (let corner = 0; corner < 3; corner++) {
      const a = indices.getX(triangle + corner);
      const b = indices.getX(triangle + ((corner + 1) % 3));
      const edge = Math.hypot(uv.getX(a) - uv.getX(b), uv.getY(a) - uv.getY(b));
      expect(edge).toBeLessThanOrEqual(1 / precision + 1e-8);
    }
  preview.dispose();
  material.dispose();
});

it('本地无细分对比仍保留原始三角形', async () => {
  const material = new MeshBasicMaterial();
  const preview = prepareShowcaseGeometry(
    'cube',
    material,
    await loadOpenModel('https://assets.invalid/', 'test'),
    false
  );
  expect((preview.model.children[0] as Mesh).geometry.index!.count).toBe(3);
  preview.dispose();
  material.dispose();
});
