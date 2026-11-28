import { describe, expect, it } from 'vitest';
import {
  defaultMaterialSettings,
  availableMaterialPresets,
  type TexturePixels,
  type TextureSurfacePixels,
} from '@/lib/textures/material-presets';
import { transformMaterial } from '@/lib/textures/transform-material';

function createSource(size = 4): TexturePixels {
  const pixels = Object.fromEntries(
    ['color', 'normal', 'roughness', 'height', 'metalness'].map((channel) => [
      channel,
      new Uint8ClampedArray(size * size * 4),
    ])
  ) as unknown as TexturePixels;
  for (let i = 0; i < size * size; i++) {
    pixels.color.set([40 + i * 8, 60 + i * 6, 80 + i * 4, 255], i * 4);
    pixels.normal.set([170, 110, 245, 255], i * 4);
    pixels.roughness.set([128, 128, 128, 255], i * 4);
    pixels.height.set([80 + i, 80 + i, 80 + i, 255], i * 4);
    pixels.metalness.set([0, 0, 0, 255], i * 4);
  }
  return pixels;
}

describe('材料图片调整', () => {
  it('高强度预览保留连续高低差，不把不同高度截成相同的尖峰或平面', () => {
    const source = createSource();
    for (let pixel = 0; pixel < 16; pixel++) {
      const height = 32 + pixel * 12;
      source.height.set([height, height, height, 255], pixel * 4);
    }
    const defaults = defaultMaterialSettings('plaster');
    const baseline = new Float32Array(16);
    const raised = new Float32Array(16);
    transformMaterial(
      source,
      4,
      { ...defaults, seed: 0 },
      defaults.roughness,
      4,
      baseline
    );
    transformMaterial(
      source,
      4,
      { ...defaults, seed: 0, relief: defaults.relief * 2.57 },
      defaults.roughness,
      4,
      raised
    );
    expect(new Set(raised).size).toBe(16);
    expect(raised[0]).toBeLessThan(0);
    expect(raised[15]).toBeGreaterThan(1);
    for (let pixel = 1; pixel < 16; pixel++)
      expect(raised[pixel] - raised[pixel - 1]).toBeCloseTo(
        (baseline[pixel] - baseline[pixel - 1]) * 2.57,
        6
      );
  });
  it('从默认值调大凹凸时，原本最高和最低的位置不会反而变平', () => {
    const source = createSource();
    source.height.set([0, 0, 0, 255], 0);
    source.height.set([255, 255, 255, 255], 4);
    const settings = defaultMaterialSettings('plaster');
    let previous = transformMaterial(source, 4, settings, settings.roughness);
    for (const relief of [1.1, 1.5, 2, 3]) {
      const output = transformMaterial(
        source,
        4,
        { ...settings, relief },
        settings.roughness
      );
      for (let pixel = 0; pixel < source.height.length; pixel += 4) {
        expect(Math.abs(output.height[pixel] - 128)).toBeGreaterThanOrEqual(
          Math.abs(previous.height[pixel] - 128)
        );
      }
      previous = output;
    }
  });
  it('新增的反光、透光、拉丝和金属编号图默认不被清空，调整时同步位置', () => {
    const source: TextureSurfacePixels = createSource();
    const channels = [
      'specular',
      'specularLevel',
      'anisotropyStrength',
      'translucency',
      'scattering',
      'hardcodedMetal',
    ] as const;
    for (const channel of channels)
      source[channel] = new Uint8ClampedArray(source.color);
    source.anisotropyRotation = new Uint8ClampedArray(source.height);
    const settings = defaultMaterialSettings('Bricks088');
    const output = transformMaterial(source, 4, settings, settings.roughness);
    for (const channel of [...channels, 'anisotropyRotation'] as const)
      expect(output[channel], channel).toEqual(source[channel]);
    const rotated = transformMaterial(
      source,
      4,
      { ...settings, rotation: 90 },
      settings.roughness
    );
    for (const channel of channels)
      expect(rotated[channel]?.slice(0, 4), channel).toEqual(
        source[channel]?.slice(48, 52)
      );
  });
  it('所有已提供的默认材质设置都不会改动原始配套图', () => {
    const source = createSource();
    for (const preset of availableMaterialPresets) {
      const settings = defaultMaterialSettings(preset.id);
      const output = transformMaterial(source, 4, settings, settings.roughness);
      for (const channel of Object.keys(source) as (keyof TexturePixels)[])
        expect(output[channel], `${preset.id}: ${channel}`).toEqual(
          source[channel]
        );
    }
  });
  it('原作者提供的孔洞遮蔽图随其他贴图一起保留和旋转', () => {
    const source = createSource();
    const occlusion = new Uint8ClampedArray(source.height);
    const settings = defaultMaterialSettings('Bricks088');
    const output = transformMaterial(
      { ...source, occlusion },
      4,
      settings,
      settings.roughness
    );
    expect(output.occlusion).toEqual(occlusion);
    const rotated = transformMaterial(
      { ...source, occlusion },
      4,
      { ...settings, rotation: 90 },
      settings.roughness
    );
    expect(rotated.occlusion?.slice(0, 4)).toEqual(occlusion.slice(48, 52));
  });
  it.each([
    'Bricks088',
    'Leather026',
    'SurfaceHumanSkin',
    'wood',
  ] as const)('%s 默认保留整套原图，不压缩高度或改变法线强度', (material) => {
    const source = createSource();
    source.height.set([0, 0, 0, 255], 0);
    source.height.set([255, 255, 255, 255], 4);
    const settings = defaultMaterialSettings(material);
    const output = transformMaterial(source, 4, settings, settings.roughness);
    for (const channel of Object.keys(source) as (keyof TexturePixels)[])
      expect(output[channel]).toEqual(source[channel]);
  });
  it('默认颜色保持原图，且不修改源图片', () => {
    const source = createSource();
    const original = new Uint8ClampedArray(source.color);
    const output = transformMaterial(
      source,
      4,
      defaultMaterialSettings('plaster'),
      0.78
    );
    expect(output.color).toEqual(original);
    expect(source.color).toEqual(original);
    expect(output.color.buffer).not.toBe(source.color.buffer);
  });

  it('粗糙度调整写入图片，并保留花纹和凹凸位置', () => {
    const source = createSource();
    const settings = defaultMaterialSettings('plaster');
    const baseline = transformMaterial(source, 4, settings, 0.78);
    const adjusted = transformMaterial(
      source,
      4,
      { ...settings, roughness: 0.5 },
      0.78
    );
    expect(adjusted.roughness[0]).toBeLessThan(baseline.roughness[0]);
    expect(adjusted.color).toEqual(baseline.color);
    expect(adjusted.normal).toEqual(baseline.normal);
  });

  it('关闭外形起伏不会抹掉表面细纹', () => {
    const source = createSource();
    const output = transformMaterial(
      source,
      4,
      { ...defaultMaterialSettings('plaster'), relief: 0 },
      0.78
    );
    expect(output.normal).toEqual(source.normal);
    expect([...output.height.slice(0, 4)]).toEqual([128, 128, 128, 255]);
  });
  it('关闭表面细节只压平法线，不改变原始高度', () => {
    const source = createSource();
    const settings = {
      ...defaultMaterialSettings('plaster'),
      detailStrength: 0,
    };
    const output = transformMaterial(source, 4, settings, settings.roughness);
    expect([...output.normal.slice(0, 4)]).toEqual([128, 128, 255, 255]);
    expect(output.height).toEqual(source.height);
  });

  it('旋转花纹时同步旋转法线方向', () => {
    const settings = { ...defaultMaterialSettings('plaster'), relief: 0.5 };
    const baseline = transformMaterial(createSource(), 4, settings, 0.78);
    const rotated = transformMaterial(
      createSource(),
      4,
      { ...settings, rotation: 90 },
      0.78
    );
    expect(rotated.color[0]).toBe(createSource().color[12 * 4]);
    expect(rotated.normal[0]).toBe(baseline.normal[1]);
    expect(
      Math.abs(rotated.normal[1] - (255 - baseline.normal[0]))
    ).toBeLessThanOrEqual(1);
  });

  it('整数平铺后每个重复区域一致', () => {
    const output = transformMaterial(
      createSource(),
      4,
      { ...defaultMaterialSettings('plaster'), repeats: 2 },
      0.78
    );
    for (const channel of Object.values(output)) {
      expect([...channel.slice(0, 4)]).toEqual([...channel.slice(8, 12)]);
      expect([...channel.slice(0, 4)]).toEqual([...channel.slice(32, 36)]);
    }
  });

  it('相同变化编号得到确定结果', () => {
    const settings = { ...defaultMaterialSettings('plaster'), seed: 17 };
    expect(transformMaterial(createSource(), 4, settings, 0.78)).toEqual(
      transformMaterial(createSource(), 4, settings, 0.78)
    );
  });

  it('调整颜色时不改变其他材料图片', () => {
    const settings = defaultMaterialSettings('plaster');
    const baseline = transformMaterial(createSource(), 4, settings, 0.78);
    const adjusted = transformMaterial(
      createSource(),
      4,
      { ...settings, tint: '#5a8f60', tintStrength: 0.7 },
      0.78
    );
    expect(adjusted.color).not.toEqual(baseline.color);
    expect(adjusted.normal).toEqual(baseline.normal);
    expect(adjusted.roughness).toEqual(baseline.roughness);
  });

  it('调整图案比例时接受 4096 像素的原图', () => {
    const size = 4096;
    const pixels = new Uint8ClampedArray(size * size * 4);
    const settings = { ...defaultMaterialSettings('plaster'), repeats: 2 };
    const output = transformMaterial(
      {
        color: pixels,
        normal: pixels,
        height: pixels,
        roughness: pixels,
        metalness: pixels,
      },
      size,
      settings,
      settings.roughness,
      4
    );
    expect(output.color).toHaveLength(4 * 4 * 4);
  });

  it('拒绝无效尺寸、无限数值、不合法颜色和会破坏平铺的角度', () => {
    const settings = defaultMaterialSettings('plaster');
    expect(() =>
      transformMaterial(createSource(), 8192, settings, 0.78)
    ).toThrow('8192');
    expect(() =>
      transformMaterial(
        createSource(),
        4,
        { ...settings, roughness: Number.NaN },
        0.78
      )
    ).toThrow('roughness');
    expect(() =>
      transformMaterial(createSource(), 4, { ...settings, tint: 'red' }, 0.78)
    ).toThrow('red');
    expect(() =>
      transformMaterial(
        createSource(),
        4,
        { ...settings, rotation: 45 as 90 },
        0.78
      )
    ).toThrow('45');
    expect(() =>
      transformMaterial(createSource(), 4, { ...settings, repeats: 1.5 }, 0.78)
    ).toThrow('1.5');
    expect(() =>
      transformMaterial(createSource(), 4, { ...settings, repeats: 12 }, 0.78)
    ).not.toThrow();
    expect(() =>
      transformMaterial(createSource(), 4, { ...settings, repeats: 13 }, 0.78)
    ).toThrow('13');
  });
});
