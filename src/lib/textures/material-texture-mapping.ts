import type { MaterialSettings } from './material-presets';

export interface MaterialTextureMapping {
  scale: [number, number];
  offset: [number, number];
  rotationDegrees: number;
}

// 从左下角读取模型坐标，依次缩放、绕原点旋转、偏移；图片内容保持原样。
export function materialTextureMapping(
  {
    material,
    repeats,
    rotation,
    seed,
  }: Pick<MaterialSettings, 'repeats' | 'rotation' | 'seed'> & {
    material?: MaterialSettings['material'];
  },
  width: number,
  height = width
): MaterialTextureMapping {
  // AI 材质界面的 1× 对应原来的 2× 铺图密度，不改变滑杆数值和原图。
  const density = material?.startsWith('external:ai_') ? 2 : 1;
  const x = repeats * density * Math.max(1, height / width);
  const y = repeats * density * Math.max(1, width / height);
  const offset = (repeat: number, length: number, shift: number) =>
    (Math.floor((Math.max(0, 1 - repeat) * length) / 2) +
      Math.floor(((shift % 1024) * length) / 1024)) /
    length;
  const ox = offset(x, width, seed * 73);
  const oy = offset(y, height, seed * 137);
  if (rotation === 90)
    return {
      scale: [y, x],
      offset: [x + offset(x, width, seed * 137), offset(y, height, seed * 73)],
      rotationDegrees: 90,
    };
  if (rotation === 180)
    return {
      scale: [x, y],
      offset: [1 - ox, y + oy],
      rotationDegrees: 180,
    };
  if (rotation === 270)
    return {
      scale: [y, x],
      offset: [
        1 - x - offset(x, width, seed * 137),
        1 - offset(y, height, seed * 73),
      ],
      rotationDegrees: 270,
    };
  return { scale: [x, y], offset: [ox, 1 - y - oy], rotationDegrees: 0 };
}

// glTF 的图片坐标从左上角开始，两个方向的纵坐标都要翻转。
export function gltfTextureTransform(mapping: MaterialTextureMapping) {
  const radians = (mapping.rotationDegrees * Math.PI) / 180;
  const sin = [0, 1, 0, -1][mapping.rotationDegrees / 90];
  const cos = [1, 0, -1, 0][mapping.rotationDegrees / 90];
  return {
    scale: mapping.scale,
    offset: [
      mapping.offset[0] - sin * mapping.scale[1],
      1 - cos * mapping.scale[1] - mapping.offset[1],
    ],
    rotation: -radians,
  };
}
