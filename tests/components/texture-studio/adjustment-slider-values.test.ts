import { expect, it } from 'vitest';
import {
  strengthFromSlider,
  strengthSliderPosition,
  snapSliderToDefault,
} from '@/components/texture-studio/adjustment-slider-values';

it('细纹与起伏的滑杆都以零为中点，保留原始强度，并在右侧增加灵敏度', () => {
  for (const maximum of [6, 10]) {
    expect(strengthFromSlider(-1, maximum)).toBe(0);
    expect(strengthFromSlider(0, maximum)).toBe(1);
    expect(strengthFromSlider(1, maximum)).toBe(maximum);
    expect(strengthFromSlider(0.1, maximum)).toBeGreaterThan(1.1);
    expect(strengthSliderPosition(1, maximum)).toBe(0);
    for (const position of [-1, -0.5, 0, 0.1, 0.8, 1]) {
      expect(
        strengthSliderPosition(strengthFromSlider(position, maximum), maximum)
      ).toBeCloseTo(position);
    }
  }
});

it('靠近默认位置时双向吸附，离开吸附范围后正常调整', () => {
  for (const value of [-0.08, -0.04, -0.01, 0, 0.01, 0.04, 0.08])
    expect(snapSliderToDefault(value, -1, 1, 0)).toBe(0);
  for (const value of [-1, -0.09, 0.09, 1])
    expect(snapSliderToDefault(value, -1, 1, 0)).toBe(value);
  expect(snapSliderToDefault(4.9, 0, 10, 5)).toBe(5);
  expect(snapSliderToDefault(5.3, 0, 10, 5)).toBe(5);
  expect(snapSliderToDefault(5.5, 0, 10, 5)).toBe(5.5);
  expect(snapSliderToDefault(0.01, 0, 1, 0)).toBe(0);
});
