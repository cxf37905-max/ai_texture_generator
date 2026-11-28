import { maxMaterialRelief, type ModelShape } from './material-presets';
import type { MaterialCategory } from './material-categories';

// 石头、地形和建材为 75 档（0.0375），木材为 30 档，其余为 50 档。
const baselineDepthLimit: Record<ModelShape, number> = {
  plane: 0.05,
  'terrain-block': 0.0375,
  sphere: 0.05,
  cube: 0.0375,
  wall: 0.0375,
  table: 0.015,
  furniture: 0.025,
  clothing: 0.025,
  armor: 0.025,
  creature: 0.025,
  props: 0.025,
  industrial: 0.025,
  tire: 0.025,
  packaging: 0.025,
  'car-seat': 0.025,
};

export function previewShapeDepth(
  baseScale: number,
  multiplier: number,
  shape: ModelShape,
  category?: MaterialCategory
) {
  // 共用模型或切换预览模型时，石头和地形仍使用 75 档，其他材料仍使用 50 档。
  const depthLimit =
    category === 'terrain' || category === 'stone'
      ? 0.0375
      : category === 'other'
        ? 0.025
        : baselineDepthLimit[shape];
  return (
    Math.min(baseScale, depthLimit) *
    Math.min(maxMaterialRelief, Math.max(0, multiplier))
  );
}
