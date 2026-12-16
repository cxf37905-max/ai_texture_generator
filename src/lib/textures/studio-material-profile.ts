import {
  type MaterialId,
  defaultMaterialSettings,
  maxMaterialRelief,
  getMaterialPreset,
  type ModelShape,
} from './material-presets';
import type { MaterialRenderSettings } from './material-render-settings';
import { previewRelief } from './preview-relief';
import { materialReliefScale } from './material-relief-scales';
import { materialPresentation } from './material-presentation';
import { previewShapeDepth } from './preview-shape-depth';

export const studioDefaultRepeats = 1;
// AI 生成材质共用固定突起基准，不随展示模型或材质分类变化。
const aiTextureDepth = 0.025;

// 数值按本站统一后的展示模型设置，可在这里逐款校准。
// 模型边长约 2.05，位移值低于 0.05 时肉眼基本看不出起伏。
const depthByFamily: Record<string, number> = {
  Metal: 0.048,
  'Glass, Ice & Water': 0.06,
  Leather: 0.08,
};

// 单片叶子类贴图（cgbookcase 扫描叶、ambientCG Leaf 系列）：透明底上只有
// 孤立一片叶子，铺一遍盖不满展示模型，默认铺 2×2。满铺的落叶地面类
// （ph_leafy_grass、gl_Leaf_001）不在列。基准取 2 时滑杆 0.5×-6× 全档位
// 换算结果（1-12）都落在 repeats 合法区间，不会触发校验错误。
const decalLeafRepeats = 2;

function isDecalLeafMaterial(material: MaterialId) {
  return /^external:(cg_[a-z0-9_]*leaf[a-z0-9_]*|leaf\d+)$/i.test(material);
}

export function studioMaterialDefaults(material: MaterialId) {
  // 这里的重复次数是实际铺图值，界面把每款材质的默认铺法显示为 1×。
  return {
    ...defaultMaterialSettings(material),
    repeats: isDecalLeafMaterial(material)
      ? decalLeafRepeats
      : studioDefaultRepeats,
  };
}

export function studioMaterialRenderSettings(
  material: MaterialId,
  relief: number,
  hasMetalnessMap: boolean,
  shape: ModelShape = materialPresentation(material).shape,
  detailStrength = 1
): MaterialRenderSettings {
  const preset = getMaterialPreset(material);
  const optics = 'optics' in preset ? preset.optics : undefined;
  const baseline = defaultMaterialSettings(material).relief;
  const strength = baseline > 0 ? relief / baseline : relief;
  const useDepth = materialReliefScale(material);
  return {
    displacement: {
      scale: material.startsWith('external:ai_')
        ? aiTextureDepth * Math.min(maxMaterialRelief, Math.max(0, strength))
        : material === 'clear-glass'
          ? 0
          : previewShapeDepth(
              (depthByFamily[preset.family] ?? previewRelief(material)) *
                useDepth,
              strength,
              shape,
              materialPresentation(material).category
            ),
      midlevel: 0.5,
    },
    normalStrength: detailStrength,
    roughness: 1,
    metalness: hasMetalnessMap ? 1 : 0,
    ior: optics?.ior ?? 1.5,
    transmission: optics?.transmission ?? 0,
    thickness: optics?.thickness ?? 0,
  };
}
