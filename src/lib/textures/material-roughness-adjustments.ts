// 中间保留原图，两端分别到完全光滑与完全粗糙，不截掉中间的纹理层次。
import type { MaterialSettings } from './material-presets';

export function materialRoughnessAdjustment(
  settings: MaterialSettings,
  baseline: number
) {
  return (
    settings.roughnessAdjustment ??
    roughnessAdjustment(settings.roughness, baseline)
  );
}

export function roughnessAdjustment(value: number, baseline: number) {
  if (value === baseline) return 0;
  return value < baseline
    ? (value - baseline) / Math.max(baseline, 0.000001)
    : (value - baseline) / Math.max(1 - baseline, 0.000001);
}

export function adjustedRoughness(value: number, adjustment: number) {
  return adjustment < 0
    ? value * (1 + adjustment)
    : value + (1 - value) * adjustment;
}

export function roughnessSetting(adjustment: number, baseline: number) {
  return adjustment < 0
    ? baseline * (1 + adjustment)
    : baseline + (1 - baseline) * adjustment;
}

// 保持已有材质数值不变，让滑杆中间段更明显；两端仍为完全光滑和完全粗糙。
export function roughnessFromSlider(position: number) {
  return Math.sign(position) * (1 - (1 - Math.abs(position)) ** 3);
}

export function roughnessSliderPosition(adjustment: number) {
  return Math.sign(adjustment) * (1 - Math.cbrt(1 - Math.abs(adjustment)));
}
