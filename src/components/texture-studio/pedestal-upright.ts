import { type BufferGeometry, Quaternion, Vector3 } from 'three';

// 根据原石墩柱身八个横截面的中心拟合，只校正原模型的整体偏斜。
const uprightRotation = new Quaternion().setFromUnitVectors(
  new Vector3(0.005652800888883054, 1, -0.00454954875167944).normalize(),
  new Vector3(0, 1, 0)
);

export function straightenPedestal(geometry: BufferGeometry) {
  geometry.applyQuaternion(uprightRotation);
}
