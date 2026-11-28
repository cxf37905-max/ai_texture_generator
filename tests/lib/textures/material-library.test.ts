import {
  defaultMaterialSettings,
  getMaterialPreset,
  maxMaterialRelief,
  textureChannels,
  type TexturePixels,
} from '@/lib/textures/material-presets';
import { previewRelief } from '@/lib/textures/preview-relief';
import { transformMaterial } from '@/lib/textures/transform-material';
import { describe, expect, it } from 'vitest';

describe('材质库与贴图调整', () => {
  const size = 64;
  const bricks = getMaterialPreset('Bricks001');
  // 固定像素只用来检查现有调整，不依赖已经停用的程序纹理生成器。
  const source = Object.fromEntries(
    textureChannels.map((channel) => [
      channel,
      Uint8ClampedArray.from({ length: size * size * 4 }, (_, index) =>
        index % 4 === 3
          ? 255
          : channel === 'height'
            ? 96 + (Math.floor(index / 4) % 64)
            : 128
      ),
    ])
  ) as unknown as TexturePixels;
  const settings = defaultMaterialSettings(bricks.id);

  it('光滑黑皮革与缝制深色皮革使用各自校准的凹凸强度', () => {
    expect(defaultMaterialSettings('Leather026').relief).toBe(0.04);
    expect(defaultMaterialSettings('Leather034C').relief).toBe(1);
  });

  it('调整路径保留配套五张图', () => {
    const pixels = transformMaterial(source, size, settings, bricks.roughness);
    for (const channel of textureChannels) {
      expect(pixels[channel]).toHaveLength(size * size * 4);
      expect(pixels[channel][3]).toBe(255);
    }
  });

  it('原始高度图用同一展示比例，不按材质类别再制造不同的起伏', () => {
    expect(previewRelief('Bricks001')).toBe(previewRelief('Fabric019'));
    expect(previewRelief('Fabric019')).toBeGreaterThan(0);
    expect(previewRelief('clear-glass')).toBe(0);
  });

  it('提高形状深度会增加高度差，也保留砖面层次', () => {
    expect(settings.relief).toBe(1);
    const heights = (relief: number) =>
      transformMaterial(
        source,
        size,
        { ...settings, relief },
        bricks.roughness
      ).height.filter((_, index) => index % 4 === 0);
    const normal = heights(1);
    const raised = heights(maxMaterialRelief);
    expect(Math.max(...raised) - Math.min(...raised)).toBeGreaterThan(
      Math.max(...normal) - Math.min(...normal)
    );
    expect(new Set(raised).size).toBeGreaterThan(12);
    expect(() => heights(maxMaterialRelief + 0.01)).toThrow('Relief strength');
  });
});
