import type { AuthorMaterialSettings } from './author-material-settings';
import { getMaterialPreset, type MaterialId } from './material-presets';
import { previewRelief } from './preview-relief';
import type { MaterialTextureMapping } from './material-texture-mapping';

export interface MaterialRenderSettings {
  displacement: { scale: number; midlevel: number };
  normalStrength: number;
  roughness: number;
  metalness: number;
  ior: number;
  transmission: number;
  thickness: number;
  scatteringStrength?: number;
  scatteringInput?: 'scale';
  textureMapping?: MaterialTextureMapping;
}

// 预览和下载只使用这一份设置；图片里已经包含的调整不再乘第二遍。
export function materialRenderSettings(
  material: MaterialId,
  relief: number,
  author?: AuthorMaterialSettings,
  hasMetalnessMap?: boolean
): MaterialRenderSettings {
  const preset = getMaterialPreset(material);
  const optics = 'optics' in preset ? preset.optics : undefined;
  return {
    displacement: {
      scale:
        relief === 0 || author?.usesDisplacement === false
          ? 0
          : (author?.displacement?.scale ?? previewRelief(material)),
      midlevel: author?.displacement?.midlevel ?? 0.5,
    },
    normalStrength: author?.normalStrength ?? 1,
    roughness: author?.roughness ?? 1,
    metalness:
      author?.metalness ?? ((hasMetalnessMap ?? preset.metallic) ? 1 : 0),
    ior: author?.ior ?? optics?.ior ?? 1.5,
    transmission: author?.transmission ?? optics?.transmission ?? 0,
    thickness: optics?.thickness ?? 0,
    scatteringStrength: author?.scatteringStrength,
    scatteringInput: author?.scatteringInput,
  };
}
