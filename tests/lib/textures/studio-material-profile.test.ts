import {
  studioMaterialDefaults,
  studioMaterialRenderSettings,
} from '@/lib/textures/studio-material-profile';
import { defaultMaterialSettings } from '@/lib/textures/material-presets';
import { registerExternalMaterial } from '@/lib/textures/external-materials';
import { expect, it } from 'vitest';
import { aiTexturePreset } from '@/lib/textures/ai-texture-preset';
import { materialCategories } from '@/lib/textures/material-categories';
import { aiPreviewModels } from '@/lib/textures/ai-preview-settings';

registerExternalMaterial({
  id: 'external:cg_autumn_leaf_01',
  asset: 'external-cg_autumn_leaf_01',
  name: 'Autumn Leaf 01',
  family: 'Organic',
  color: '#948a78',
  roughness: 0.6,
  metallic: false,
  keywords: 'autumn leaf',
});
registerExternalMaterial({
  id: 'external:Leaf001',
  asset: 'external-Leaf001',
  name: 'Leaf 001',
  family: 'Organic',
  color: '#948a78',
  roughness: 0.6,
  metallic: false,
  keywords: 'leaf',
});
registerExternalMaterial({
  id: 'external:gl_Leaf_001',
  asset: 'external-gl_Leaf_001',
  name: 'Leaf 001 Stylized',
  family: 'Organic',
  color: '#948a78',
  roughness: 0.6,
  metallic: false,
  keywords: 'stylized leaf',
});
registerExternalMaterial({
  id: 'external:ph_leafy_grass',
  asset: 'external-ph_leafy_grass',
  name: 'Leafy Grass',
  family: 'Natural Ground',
  color: '#948a78',
  roughness: 0.6,
  metallic: false,
  keywords: 'leafy grass',
});

function defaultScale(
  material: Parameters<typeof studioMaterialRenderSettings>[0]
) {
  return studioMaterialRenderSettings(
    material,
    defaultMaterialSettings(material).relief,
    false
  ).displacement.scale;
}

it('厚实的地形模型保留起伏空间，默认不再强行放大到过深档', () => {
  expect(defaultScale('Ground110')).toBeGreaterThan(0.02);
  expect(defaultScale('Ground110')).toBeLessThanOrEqual(0.0375);
  expect(defaultScale('Ground021')).toBeCloseTo(0.0375);
  expect(defaultScale('Bark012')).toBeLessThanOrEqual(0.05);
});

it('布料的较低原有起伏保留，不强行提高到分类上限', () => {
  expect(defaultScale('fabric')).toBeCloseTo(0.01025);
});

it('砖面和地形在 300% 之后仍继续凸起，最大档达到默认的六倍', () => {
  for (const [material, shape, limit] of [
    ['Bricks084', 'wall', 0.0375],
    ['Ground110', 'sphere', 0.0375],
  ] as const) {
    const baseline = defaultMaterialSettings(material).relief;
    const scale = (multiplier: number) =>
      studioMaterialRenderSettings(
        material,
        baseline * multiplier,
        false,
        shape
      ).displacement.scale;
    expect(scale(0)).toBe(0);
    expect(scale(6)).toBeCloseTo(scale(1) * 6);
    expect(scale(6)).toBeGreaterThan(scale(3));
    expect(scale(1)).toBeCloseTo(limit);
  }
});

it('金属模型的起伏基准上限保持 50 档', () => {
  expect(defaultScale('speaker-mesh')).toBeCloseTo(0.025);
});

it('地形和其他材料切换预览模型时，仍分别使用 75 与 50 档', () => {
  for (const category of ['terrain', 'other'] as const) {
    const id = `external:depth_${category}` as const;
    registerExternalMaterial({
      id,
      asset: `external-depth_${category}`,
      name: 'Test surface',
      family: 'Other Materials',
      color: '#948a78',
      roughness: 0.6,
      metallic: false,
      keywords: '',
      category,
    });
    expect(defaultScale(id)).toBeCloseTo(
      category === 'terrain' ? 0.0375 : 0.025
    );
  }
});

it('单片叶子材质默认铺 2×2，普通与满铺落叶材质保持 1×', () => {
  expect(studioMaterialDefaults('external:cg_autumn_leaf_01').repeats).toBe(2);
  expect(studioMaterialDefaults('external:Leaf001').repeats).toBe(2);
  expect(studioMaterialDefaults('external:ph_leafy_grass').repeats).toBe(1);
  expect(studioMaterialDefaults('external:gl_Leaf_001').repeats).toBe(1);
  expect(studioMaterialDefaults('fabric').repeats).toBe(1);
});

it.each([
  'description',
  'image',
  'photo',
] as const)('%s 在全部分类、全部AI模型中固定使用0.025，默认铺设数仍为1', (method) => {
  for (const { id: category } of materialCategories) {
    const preset = aiTexturePreset(
      {
        id: '0b193cf2-d709-4302-ae91-b4c4c09f27ef',
        method,
        status: 'completed',
        category,
        credits: 15,
      },
      category
    );
    registerExternalMaterial(preset);
    const defaults = studioMaterialDefaults(preset.id);
    expect(defaults.repeats).toBe(1);
    for (const { id: shape } of aiPreviewModels) {
      for (const multiplier of [0, 0.5, 1, 2, 6]) {
        const generated = studioMaterialRenderSettings(
          preset.id,
          defaults.relief * multiplier,
          false,
          shape
        );
        expect(generated.displacement.scale).toBeCloseTo(0.025 * multiplier);
        expect(generated.normalStrength).toBe(1);
        expect(generated.displacement.midlevel).toBe(0.5);
      }
    }
  }
});

it('从选择生成的木材保留原模型规则，布料的单独校准也不变', () => {
  const baseline = defaultMaterialSettings('wood').relief;
  expect(
    studioMaterialRenderSettings('wood', baseline, false, 'table').displacement
      .scale
  ).toBe(0.015);
  expect(
    studioMaterialRenderSettings('wood', baseline, false, 'sphere').displacement
      .scale
  ).toBe(0.05);
  expect(
    studioMaterialRenderSettings('wood', baseline, false, 'wall').displacement
      .scale
  ).toBe(0.0375);
  expect(defaultScale('fabric')).toBeCloseTo(0.01025);
});
