import { describe, expect, it } from 'vitest';
import {
  parseAiTextureMaps,
  isFalImageUrl,
} from '@/lib/textures/ai-texture-result';
import { aiTexturePreset } from '@/lib/textures/ai-texture-preset';
import { identifyMaterialMap } from '@/lib/textures/source-material-maps';
import { registerExternalMaterial } from '@/lib/textures/external-materials';
import { materialPresentation } from '@/lib/textures/material-presentation';

const images = ['basecolor', 'normal', 'roughness', 'height', 'metalness'].map(
  (map_type) => ({
    map_type,
    url: `https://v3b.fal.media/files/${map_type}.png`,
  })
);

describe('AI 材质返回值和现有预览对接', () => {
  it('按通道名称识别配套图，忽略参考图及接口返回顺序', () => {
    const maps = parseAiTextureMaps({
      images: [
        { url: 'https://v3b.fal.media/files/reference.png' },
        ...images.toReversed(),
      ],
    });
    expect(maps.color).toContain('/basecolor.png');
    expect(Object.keys(maps)).toHaveLength(5);
  });
  it('缺少贴图时拒绝冒充完整材质', () => {
    expect(() => parseAiTextureMaps({ images: images.slice(1) })).toThrow(
      'color'
    );
  });
  it.each([
    'https://fal.media.evil.example/x.png',
    'http://127.0.0.1/x',
    'https://user:pass@v3.fal.media/x',
  ])('拒绝不属于返回文件服务的地址 %s', (url) => {
    expect(isFalImageUrl(url)).toBe(false);
    expect(() =>
      parseAiTextureMaps({ images: [{ map_type: 'normal', url }] })
    ).toThrow();
  });
  it('生成贴图复用现有预览、模型和导出通道，不伪装成素材库来源', () => {
    const material = aiTexturePreset(
      {
        id: '0b193cf2-d709-4302-ae91-b4c4c09f27ef',
        status: 'completed',
        method: 'description',
        credits: 2,
        category: 'fabric',
      },
      'fabric'
    );
    registerExternalMaterial(material);
    expect(materialPresentation(material.id).shape).toBe('clothing');
    expect(material.sourceManifest?.kind).toBe('images');
    if (material.sourceManifest?.kind !== 'images')
      throw new Error('缺少原图清单');
    expect(
      material.sourceManifest.files
        ?.map((file) => identifyMaterialMap(file.name).channel)
        .sort()
    ).toEqual(['color', 'height', 'metalness', 'normal', 'roughness']);
    expect(
      material.sourceManifest.files?.every((file) =>
        file.url.startsWith('/api/texture-generation/')
      )
    ).toBe(true);
  });
});
