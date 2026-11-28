import { describe, expect, it } from 'vitest';
import {
  sharetexturesArchiveManifest,
  sharetexturesDetailUrl,
  sharetexturesMaterial,
  sharetexturesThumbnail,
} from '@/lib/textures/sharetextures-material-manifest';

describe('sharetextures-material-manifest', () => {
  it('已核验的款解析出官方 CDN zip 直链', () => {
    const origin = sharetexturesMaterial('st_anigre_1');
    if (!origin.resolution) throw new Error('anigre-1 应有可用 zip 打包');
    const manifest = sharetexturesArchiveManifest('st_anigre_1');
    expect(manifest.kind).toBe('archive');
    expect(manifest.url).toBe(
      `https://files.sharetextures.com/file/${origin.zipPath}-2K.zip`
    );
    expect(manifest.fetchHeaders?.['User-Agent']).toContain(
      'AiTextureGenerator'
    );
  });

  it('石墙按请求读取作者 1K 或 2K 原包，不再误取 255 MB 的 4K 包', () => {
    expect(sharetexturesMaterial('st_stone_wall_16').resolution).toBe(4);
    expect(sharetexturesArchiveManifest('st_stone_wall_16', 2048).url).toBe(
      'https://files.sharetextures.com/file/Share-Textures/stonewall_16-2K.zip'
    );
    expect(sharetexturesArchiveManifest('st_stone_wall_16', 1024).url).toBe(
      'https://files.sharetextures.com/file/Share-Textures/stonewall_16-1K.zip'
    );
  });

  it('下划线 slug 与连字符 slug 都能按归一键查到', () => {
    // slug 混用连字符（anigre-1）与下划线（abstract_wall_5），归一后都查得到。
    expect(sharetexturesMaterial('st_anigre_1').slug).toBe('anigre-1');
    expect(sharetexturesMaterial('st_abstract_wall_5').slug).toBe(
      'abstract_wall_5'
    );
  });

  it('详情页链接保留 API 原样 slug', () => {
    expect(sharetexturesDetailUrl('st_anigre_1')).toBe(
      'https://www.sharetextures.com/textures/wood/anigre-1'
    );
    expect(sharetexturesDetailUrl('st_abstract_wall_5')).toBe(
      'https://www.sharetextures.com/textures/abstract/abstract_wall_5'
    );
  });

  it('缩略图取站方 -min 变体', () => {
    expect(sharetexturesThumbnail('st_anigre_1')).toBe(
      'https://images.sharetextures.com/u/anigre_1-min.webp'
    );
  });

  it('无 zip 打包的款快速失败', () => {
    // camouflage_17 的详情页没有 zip 下载，zipPath/resolution 都为空。
    expect(() => sharetexturesArchiveManifest('st_camouflage_17')).toThrow(
      /no verified archive/
    );
  });

  it('未知资产快速失败', () => {
    expect(() => sharetexturesMaterial('st_not_a_real_material_999')).toThrow(
      /Unknown sharetextures material/
    );
  });
});
