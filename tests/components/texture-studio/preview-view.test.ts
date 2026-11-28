import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { resetPreviewView } from '@/components/texture-studio/preview-view';

it('恢复原有35度镜头和距离，保留用户要求的20度俯视及竖直方向', () => {
  const target = new Vector3();
  const original = new PerspectiveCamera(35, 1, 0.005, 100);
  original.position.set(0, 6.4 * Math.tan(MathUtils.degToRad(20)), 6.4);
  original.lookAt(target);
  original.updateMatrixWorld(true);
  const updated = original.clone();
  resetPreviewView(updated, target);
  const tilt = MathUtils.radToDeg(
    Math.atan2(updated.position.y, updated.position.z)
  );
  expect(tilt).toBeCloseTo(20, 10);
  expect(updated.fov).toBe(35);
  expect(updated.position.distanceTo(original.position)).toBeLessThan(1e-10);
  const projectedHeight = (camera: PerspectiveCamera) =>
    new Vector3(0, 1, 0).project(camera).y -
    new Vector3(0, -1, 0).project(camera).y;
  expect(projectedHeight(updated) / projectedHeight(original)).toBeCloseTo(
    1,
    2
  );
  expect(updated.up.toArray()).toEqual([0, 1, 0]);
});
