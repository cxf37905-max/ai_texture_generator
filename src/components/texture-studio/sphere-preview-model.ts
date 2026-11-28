import {
  Float32BufferAttribute,
  Group,
  type Material,
  Mesh,
  SphereGeometry,
} from 'three';
import { materialSurfaceSegments } from './subdivide-texture-surface';

export function createSpherePreviewModel(
  material: Material,
  subdivide: boolean
) {
  const geometry = new SphereGeometry(
    1.325,
    subdivide ? materialSurfaceSegments : 32,
    subdivide ? materialSurfaceSegments : 16
  );
  geometry.setAttribute(
    'displacementWeight',
    new Float32BufferAttribute(
      new Float32Array(geometry.getAttribute('position').count).fill(1),
      1
    )
  );
  const surface = new Mesh(geometry, material);
  surface.castShadow = surface.receiveShadow = true;
  const model = new Group();
  model.add(surface);
  const defaultRotation = model.rotation.clone();
  return {
    model,
    dispose: () => geometry.dispose(),
    resetRotation: () => model.rotation.copy(defaultRotation),
  };
}
