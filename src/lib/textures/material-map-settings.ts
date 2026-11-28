import {
  defaultMaterialSettings,
  type MaterialSettings,
} from './material-presets';
import type { MaterialMapPreview } from './source-material-maps';

// 每张平面图只响应相关的调整，避免无关滑杆触发图片替换与重新解码。
export function materialMapSettings(
  settings: MaterialSettings,
  map?: Pick<MaterialMapPreview, 'channel' | 'label' | 'filename'>
): MaterialSettings {
  const baseline = defaultMaterialSettings(settings.material);
  if (map?.label === 'Reference image') return baseline;
  const channel =
    map?.channel ??
    (map?.label === 'Normal · DirectX'
      ? 'normal'
      : /smooth|gloss/i.test(map?.filename ?? '')
        ? 'roughness'
        : map
          ? undefined
          : 'color');
  return {
    ...baseline,
    repeats: settings.repeats,
    rotation: settings.rotation,
    seed: settings.seed,
    ...(channel === 'color' && {
      tint: settings.tint,
      tintStrength: settings.tintStrength,
      brightness: settings.brightness,
      saturation: settings.saturation,
    }),
    ...(channel === 'normal' && { detailStrength: settings.detailStrength }),
    ...(channel === 'roughness' && {
      roughness: settings.roughness,
      roughnessAdjustment: settings.roughnessAdjustment,
    }),
  };
}
