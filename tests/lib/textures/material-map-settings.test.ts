import { expect, it } from 'vitest';
import { materialMapSettings } from '@/lib/textures/material-map-settings';
import { defaultMaterialSettings } from '@/lib/textures/material-presets';
import type { MaterialMapPreview } from '@/lib/textures/source-material-maps';

const baseline = defaultMaterialSettings('wood');
const color = {
  channel: 'color',
  label: 'Base color',
  filename: 'color.png',
} as const;
const normal = {
  channel: 'normal',
  label: 'Normal · OpenGL',
  filename: 'normal.png',
} as const;
const roughness = {
  channel: 'roughness',
  label: 'Roughness',
  filename: 'roughness.png',
} as const;

it('表面三个滑杆不会使颜色图重建或丢失', () => {
  const key = JSON.stringify(materialMapSettings(baseline, color));
  const changed = {
    ...baseline,
    roughness: 0.2,
    roughnessAdjustment: -0.8,
    detailStrength: 10,
    relief: 6,
  };
  expect(JSON.stringify(materialMapSettings(changed, color))).toBe(key);
  expect(
    materialMapSettings({ ...baseline, brightness: 0.2 }, color).brightness
  ).toBe(0.2);
});

it('细纹和粗糙度只刷新对应贴图，外形起伏不改写任何平面图', () => {
  for (const map of [color, normal, roughness]) {
    expect(materialMapSettings({ ...baseline, relief: 6 }, map)).toEqual(
      materialMapSettings(baseline, map)
    );
  }
  expect(
    materialMapSettings({ ...baseline, detailStrength: 10 }, normal)
      .detailStrength
  ).toBe(10);
  expect(
    materialMapSettings({ ...baseline, roughnessAdjustment: -0.8 }, roughness)
      .roughnessAdjustment
  ).toBe(-0.8);
  expect(
    materialMapSettings({ ...baseline, roughnessAdjustment: -0.8 }, normal)
  ).toEqual(materialMapSettings(baseline, normal));
});

it('旋转和重复仍作用于对应平面图，备用法线保留细纹调整', () => {
  const backup: Pick<MaterialMapPreview, 'label' | 'filename'> = {
    label: 'Normal · DirectX',
    filename: 'normal_dx.png',
  };
  expect(
    materialMapSettings(
      { ...baseline, rotation: 90, repeats: 2, detailStrength: 4 },
      backup
    )
  ).toMatchObject({ rotation: 90, repeats: 2, detailStrength: 4 });
});
