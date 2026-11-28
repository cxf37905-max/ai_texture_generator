import { MathUtils, type PerspectiveCamera, type Vector3 } from 'three';

export function resetPreviewView(camera: PerspectiveCamera, target: Vector3) {
  const distance = 6.4;
  camera.fov = 35;
  camera.up.set(0, 1, 0);
  camera.position.set(
    target.x,
    target.y + distance * Math.tan(MathUtils.degToRad(20)),
    target.z + distance
  );
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
}
