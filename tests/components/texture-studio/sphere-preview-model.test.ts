import { createSpherePreviewModel } from '@/components/texture-studio/sphere-preview-model';
import { materialCategories } from '@/lib/textures/material-categories';
import { type Mesh, MeshBasicMaterial, type SphereGeometry } from 'three';
import { expect, it, vi } from 'vitest';

it('地形和其他材质的离线圆球保留精度 500 的表面', async () => {
  for (const id of ['terrain', 'other'])
    expect(
      materialCategories.find((category) => category.id === id)?.shape
    ).toBe('sphere');
  const fetchModel = vi.spyOn(globalThis, 'fetch');
  const material = new MeshBasicMaterial();
  const result = createSpherePreviewModel(material, true);
  const mesh = result.model.children[0] as Mesh<SphereGeometry>;
  expect(mesh.geometry.parameters).toMatchObject({
    radius: 1.325,
    widthSegments: 500,
    heightSegments: 500,
  });
  expect(mesh.geometry.getAttribute('uv').count).toBe(
    mesh.geometry.getAttribute('position').count
  );
  expect(mesh.material).toBe(material);
  expect(fetchModel).not.toHaveBeenCalled();
  result.model.rotation.y = 1;
  result.resetRotation();
  expect(result.model.rotation.y).toBe(0);
  result.dispose();
  material.dispose();
  fetchModel.mockRestore();
});
