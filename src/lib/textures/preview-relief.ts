import { getMaterialPreset, type MaterialId } from './material-presets';

// 网页模型的位移幅度，不能当成原作者渲染场景的参数。
// 原图保留自身高低关系；滑杆继续以原图为基准调整，不改写原图对比度。
const previewDisplacementScale = 0.025;
const previewTileSize = 2.05;

export function previewRelief(material: MaterialId) {
  const preset = getMaterialPreset(material);
  return preset.id === 'clear-glass'
    ? 0
    : previewDisplacementScale * previewTileSize;
}
