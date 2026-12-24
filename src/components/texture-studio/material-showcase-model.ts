import type { ModelShape } from '@/lib/textures/material-presets';
import { Group, Mesh, type Material } from 'three';
import { loadOpenModel } from './open-preview-model';
import { readPreparedShowcaseModel } from './read-prepared-showcase-model';
import { showcaseModels } from './showcase-model-config';

export async function createShowcaseModel(
  shape: Exclude<ModelShape, 'plane'>,
  selected: Material,
  root: string,
  subdivide = true,
  modelsRoot = root
) {
  const definition = shape === 'sphere' ? undefined : showcaseModels[shape];
  const asset = definition?.asset ?? 'sphere';
  // 默认木箱的锁扣一直需要原始材质，不必等大模型下载、解码后才取。
  const [geometry, hardware] = await Promise.allSettled([
    readPreparedShowcaseModel(root, asset, subdivide),
    asset === 'storage-chest' ? loadOpenModel(root, asset) : undefined,
  ]);
  if (geometry.status === 'rejected') {
    if (hardware.status === 'fulfilled') hardware.value?.dispose();
    throw geometry.reason;
  }
  const meshes = geometry.value;
  let original: Awaited<ReturnType<typeof loadOpenModel>> | undefined;
  try {
    if (hardware.status === 'rejected') throw hardware.reason;
    original = hardware.value;
    if (!original && meshes.some((mesh) => mesh.materialSlots.includes(false)))
      original = await loadOpenModel(
        shape === 'cube' ? modelsRoot : root,
        asset
      );
    const model = new Group();
    for (const mesh of meshes) {
      const source = original?.meshes.find(
        (sourceMesh) => sourceMesh.name === mesh.name
      );
      const sourceMaterials = source ? [source.material].flat() : [];
      const materials = mesh.materialSlots.map((textured, index) => {
        if (textured) return selected;
        const material = sourceMaterials[index];
        if (!material)
          throw new Error(
            `模型缺少原始材质槽位：${asset}/${mesh.name}/${index}`
          );
        return material;
      });
      const surface = new Mesh(
        mesh.geometry,
        materials.length === 1 ? materials[0] : materials
      );
      surface.name = mesh.name;
      surface.castShadow = surface.receiveShadow = true;
      model.add(surface);
    }
    model.rotation.y = definition?.yaw ?? 0;
    const defaultRotation = model.rotation.clone();
    return {
      model,
      dispose: () => {
        for (const mesh of meshes) mesh.geometry.dispose();
        original?.dispose();
      },
      resetRotation: () => model.rotation.copy(defaultRotation),
    };
  } catch (error) {
    for (const mesh of meshes) mesh.geometry.dispose();
    original?.dispose();
    throw error;
  }
}
