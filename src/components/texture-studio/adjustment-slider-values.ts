// 0 对应原始强度，左侧减到零，右侧在保持 -100 到 100 的刻度下放大效果。
export function strengthSliderPosition(multiplier: number, maximum: number) {
  return multiplier <= 1 ? multiplier - 1 : (multiplier - 1) / (maximum - 1);
}

export function strengthFromSlider(position: number, maximum: number) {
  return position <= 0 ? 1 + position : 1 + position * (maximum - 1);
}

// 拖动到默认位置附近时吸附；键盘和数字输入仍允许精确微调。
export function snapSliderToDefault(
  value: number,
  min: number,
  max: number,
  defaultValue: number
) {
  return Math.abs(value - defaultValue) <= (max - min) * 0.04
    ? defaultValue
    : value;
}
