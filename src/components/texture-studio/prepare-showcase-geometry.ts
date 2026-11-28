import type { ModelShape } from '@/lib/textures/material-presets';
import { Box3, Group, Mesh, type Material, Vector3 } from 'three';
import type { loadOpenModel } from './open-preview-model';
import { projectPedestalUv } from './pedestal-uv';
import { straightenPedestal } from './pedestal-upright';
import { materialSurfaceSegments } from './subdivide-texture-surface';
import {
  capturePreviewPose,
  preparePreviewSurface,
} from './preview-surface-geometry';

import { showcaseModels } from './showcase-model-config';

export function prepareShowcaseGeometry(
  shape: Exclude<ModelShape, 'plane' | 'sphere'>,
  selected: Material,
  source: Awaited<ReturnType<typeof loadOpenModel>>,
  subdivide = true
) {
  const {
    asset,
    slots,
    part,
    yaw,
    segments = materialSurfaceSegments,
  } = showcaseModels[shape];
  const { scene, meshes, dispose } = source;
  let textured = false;
  for (const mesh of meshes) {
    mesh.castShadow = mesh.receiveShadow = true;
    if (
      part &&
      mesh.parent?.name !== part &&
      !mesh.name.replaceAll('_', ' ').startsWith(part)
    ) {
      mesh.removeFromParent();
      continue;
    }
    if (!mesh.geometry.hasAttribute('uv')) continue;
    if (asset === 'versailles-pedestal') {
      straightenPedestal(mesh.geometry);
      projectPedestalUv(mesh.geometry);
    }
    const applyTexture = (original: Material) => {
      if (slots && !slots.includes(original.name)) return original;
      textured = true;
      return selected;
    };
    mesh.material = Array.isArray(mesh.material)
      ? mesh.material.map(applyTexture)
      : applyTexture(mesh.material);
  }
  if (!textured) {
    dispose();
    throw new Error(
      `Model ${asset} is missing the required texture surface: ${slots?.join(', ') ?? 'all surfaces'}.`
    );
  }
  const bounds = new Box3().setFromObject(scene);
  const size = bounds.getSize(new Vector3());
  scene.position.sub(bounds.getCenter(new Vector3()));
  const model = new Group();
  model.add(scene);
  model.scale.setScalar(2.65 / Math.max(size.x, size.y, size.z));
  model.updateMatrixWorld(true);
  const prepared = new Group();
  for (const mesh of meshes) {
    if (!mesh.parent) continue;
    const materials = [mesh.material].flat();
    const texturedSlots = new Set(
      materials.flatMap((material, index) =>
        material === selected ? [index] : []
      )
    );
    const posed = capturePreviewPose(mesh);
    const geometry = preparePreviewSurface(
      posed,
      mesh.matrixWorld,
      texturedSlots,
      segments,
      true,
      subdivide
    );
    if (posed !== mesh.geometry) posed.dispose();
    const surface = new Mesh(geometry, mesh.material);
    surface.name = mesh.name;
    surface.userData.materialSlots = materials.map(
      (material) => material === selected
    );
    surface.castShadow = surface.receiveShadow = true;
    prepared.add(surface);
  }
  prepared.rotation.y = yaw ?? 0;
  const defaultRotation = prepared.rotation.clone();
  return {
    model: prepared,
    dispose: () => {
      for (const mesh of prepared.children as Mesh[]) mesh.geometry.dispose();
      dispose();
    },
    resetRotation: () => prepared.rotation.copy(defaultRotation),
  };
}
