import type { BufferGeometry } from 'three';

const textureUnitsPerModelUnit = 0.23;

export function projectPedestalUv(geometry: BufferGeometry) {
  const uv = geometry.getAttribute('uv');
  const position = geometry.getAttribute('position');
  for (let index = 0; index < uv.count; index++) {
    const u = uv.getX(index);
    const v = uv.getY(index);
    const x = position.getX(index);
    const y = position.getY(index);
    const z = position.getZ(index);
    // 原坐标只用来区分柱顶和四个侧面。贴图方向和比例由模型的实际位置决定。
    const top = u > 0.72 && v > 0.69;
    const horizontal =
      top || (u < 0.65 && v < 0.346) ? x : u < 0.345 ? -x : x > 0 ? -z : z;
    uv.setXY(
      index,
      0.5 + horizontal * textureUnitsPerModelUnit,
      0.5 + (top ? z : -y) * textureUnitsPerModelUnit
    );
  }
  uv.needsUpdate = true;
}
