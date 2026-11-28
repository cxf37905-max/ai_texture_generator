import { describe, expect, it } from 'vitest';
import {
  defaultMaterialSettings,
  type ModelShape,
} from '@/lib/textures/material-presets';
import { transformMaterial } from '@/lib/textures/transform-material';
import {
  adjustedRoughness,
  materialRoughnessAdjustment,
  roughnessFromSlider,
  roughnessSliderPosition,
} from '@/lib/textures/material-roughness-adjustments';
import { studioMaterialRenderSettings } from '@/lib/textures/studio-material-profile';
import { aiPreviewSettingsSchema } from '@/lib/textures/ai-preview-settings';
import { materialImageSampling } from '@/lib/textures/material-image-sampling';
import { materialColorAdjustments } from '@/lib/textures/material-color-adjustments';

const defaults = defaultMaterialSettings('wood');
const source = {
  color: new Uint8ClampedArray([80, 110, 140, 255]),
  normal: new Uint8ClampedArray([170, 110, 245, 255]),
  height: new Uint8ClampedArray([150, 150, 150, 255]),
};

describe('新版材质调整', () => {
  it('颜色强度零点保留原图，两侧分别使用所选色与相反色，下载和预览共用换算', () => {
    const red = { ...defaults, tint: '#ff0000', tintStrength: 1 };
    const cyan = { ...red, tintStrength: -1 };
    expect(materialColorAdjustments(red)).toMatchObject({
      tint: [1, 0, 0],
      strength: 1,
    });
    expect(materialColorAdjustments(cyan)).toMatchObject({
      tint: [0, 1, 1],
      strength: 1,
    });
    const positive = transformMaterial(source, 1, red, defaults.roughness);
    const negative = transformMaterial(source, 1, cyan, defaults.roughness);
    expect(positive.color[0]).toBeGreaterThan(0);
    expect(positive.color[1]).toBe(0);
    expect(negative.color[0]).toBe(0);
    expect(negative.color[1]).toBeGreaterThan(0);
    expect(negative.color[1]).toBe(negative.color[2]);
    expect(negative.color[3]).toBe(source.color[3]);
    expect(() =>
      transformMaterial(
        source,
        1,
        { ...red, tintStrength: -1.01 },
        defaults.roughness
      )
    ).toThrow('tintStrength');
    expect(
      aiPreviewSettingsSchema.safeParse({ model: 'table', ...cyan }).success
    ).toBe(true);
  });
  it('默认颜色和法线逐像素保持原样', () => {
    const output = transformMaterial(source, 1, defaults, defaults.roughness);
    expect(output.color).toEqual(source.color);
    expect(output.normal).toEqual(source.normal);
  });
  it('明暗可明显变浅和变深，饱和度可以归零，透明度保持原样', () => {
    const light = transformMaterial(
      source,
      1,
      { ...defaults, brightness: 0.5 },
      defaults.roughness
    );
    const dark = transformMaterial(
      source,
      1,
      { ...defaults, brightness: -0.5 },
      defaults.roughness
    );
    expect(light.color[0]).toBeGreaterThan(source.color[0] + 50);
    expect(dark.color[0]).toBeLessThan(source.color[0]);
    const gray = transformMaterial(
      source,
      1,
      { ...defaults, saturation: 0 },
      defaults.roughness
    );
    expect(gray.color[0]).toBe(gray.color[1]);
    expect(gray.color[1]).toBe(gray.color[2]);
    expect(gray.color[3]).toBe(255);
  });
  it('粗糙度两端确实到达光滑与哑光，默认保留每个原图值', () => {
    for (const value of [0.1, 0.5, 0.9]) {
      expect(adjustedRoughness(value, -1)).toBe(0);
      expect(adjustedRoughness(value, 0)).toBe(value);
      expect(adjustedRoughness(value, 1)).toBe(1);
    }
    expect(
      materialRoughnessAdjustment(
        { ...defaults, roughness: 1, roughnessAdjustment: 1 },
        1
      )
    ).toBe(1);
  });
  it('细纹增强不会扩大高度或改变外形起伏参数', () => {
    const output = transformMaterial(
      source,
      1,
      { ...defaults, detailStrength: 10 },
      defaults.roughness
    );
    expect(output.height).toEqual(source.height);
    expect(output.normal[0]).toBeGreaterThan(source.normal[0]);
    const regular = studioMaterialRenderSettings(
      'wood',
      defaults.relief,
      false,
      'table',
      1
    );
    const detailed = studioMaterialRenderSettings(
      'wood',
      defaults.relief,
      false,
      'table',
      10
    );
    expect(detailed.displacement).toEqual(regular.displacement);
    expect(detailed.normalStrength).toBe(10);
    const previousMaximum = transformMaterial(
      source,
      1,
      { ...defaults, detailStrength: 3 },
      defaults.roughness
    );
    expect(output.normal[2]).toBeLessThan(previousMaximum.normal[2]);
  });
  it('分类模型按 100、75、50、30 档限制起伏，关闭位移后仍保留法线细节', () => {
    const shapes: [ModelShape, number][] = [
      ['plane', 0.05],
      ['sphere', 0.05],
      ['cube', 0.05],
      ['wall', 0.0375],
      ['table', 0.015],
      ['furniture', 0.025],
      ['clothing', 0.025],
      ['armor', 0.025],
      ['creature', 0.025],
      ['props', 0.025],
      ['industrial', 0.025],
      ['tire', 0.025],
      ['packaging', 0.025],
      ['car-seat', 0.025],
    ];
    for (const [shape, limit] of shapes) {
      for (const multiplier of [0, 1, 3, 6]) {
        const result = studioMaterialRenderSettings(
          'wood',
          defaults.relief * multiplier,
          false,
          shape,
          1
        );
        expect(result.displacement.scale).toBeCloseTo(limit * multiplier);
      }
    }
    expect(
      studioMaterialRenderSettings('wood', 0, false, 'table', 1).normalStrength
    ).toBe(1);
  });
  it('四个旋转方向重排整张贴图，270度交换长宽', () => {
    const expected = [
      [0, 1, 2, 3, 4, 5],
      [4, 2, 0, 5, 3, 1],
      [5, 4, 3, 2, 1, 0],
      [1, 3, 5, 0, 2, 4],
    ];
    for (const [index, rotation] of ([0, 90, 180, 270] as const).entries()) {
      const sampling = materialImageSampling(2, 3, { ...defaults, rotation });
      const indices = [];
      for (let y = 0; y < sampling.height; y++)
        for (let x = 0; x < sampling.width; x++)
          indices.push(sampling.index(x, y));
      expect(indices).toEqual(expected[index]);
    }
  });
  it('旧历史记录仍能读取，新调整完整保存且拒绝越界值', () => {
    const existing = {
      model: 'table',
      tint: '#ffffff',
      tintStrength: 0,
      repeats: 1,
      roughness: 0.6,
      relief: 1,
      seed: 0,
    };
    expect(aiPreviewSettingsSchema.safeParse(existing).success).toBe(true);
    const modern = {
      ...existing,
      brightness: 0.7,
      saturation: 1.7,
      detailStrength: 10,
      relief: 6,
      rotation: 270,
      roughnessAdjustment: -1,
    };
    expect(aiPreviewSettingsSchema.parse(modern)).toEqual(modern);
    expect(
      aiPreviewSettingsSchema.safeParse({ ...modern, detailStrength: 20 })
        .success
    ).toBe(false);
    expect(
      aiPreviewSettingsSchema.safeParse({ ...modern, relief: 6.1 }).success
    ).toBe(false);
  });
  it('粗糙度中间档变化更明显，但原有材质数值仍可原样恢复', () => {
    expect(roughnessFromSlider(0)).toBe(0);
    expect(roughnessFromSlider(0.5)).toBe(0.875);
    expect(roughnessFromSlider(-0.5)).toBe(-0.875);
    for (const amount of [-1, -0.8, -0.1, 0, 0.1, 0.8, 1]) {
      expect(roughnessFromSlider(roughnessSliderPosition(amount))).toBeCloseTo(
        amount
      );
    }
    expect(adjustedRoughness(0.6, roughnessFromSlider(-0.5))).toBeLessThan(
      adjustedRoughness(0.6, -0.5)
    );
    expect(adjustedRoughness(0.6, roughnessFromSlider(0.5))).toBeGreaterThan(
      adjustedRoughness(0.6, 0.5)
    );
  });
});
