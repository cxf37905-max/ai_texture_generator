import { describe, expect, it } from 'vitest';
import records from '@/lib/textures/catalog/materials.json';
import polyOrigins from '@/lib/textures/catalog/poly-origins.json';
import { sourceFileManifest } from '@/lib/textures/source-file-manifest';
import originals from '@/lib/textures/catalog/original-files.json';
import {
  getExternalMaterial,
  registerExternalMaterial,
} from '@/lib/textures/external-materials';
import { materialPresentation } from '@/lib/textures/material-presentation';
import type { ExternalMaterial } from '@/lib/textures/external-materials';
import { materialCategories } from '@/lib/textures/material-categories';

describe('完整来源目录', () => {
  it('批量收录互不重复的素材标识，并且每条都有可用分类', () => {
    expect(records.length).toBeGreaterThan(2800);
    expect(new Set(records.map((record) => record.id)).size).toBe(
      records.length
    );
    expect(
      records.every(
        (record) =>
          materialCategories.some(
            (category) => category.id === record.category
          ) && record.asset === `external-${record.id.slice(9)}`
      )
    ).toBe(true);
  });
  it('Poly Haven 条目保留作者原生 2K 配套图，不接受不完整素材', async () => {
    expect(Object.keys(polyOrigins).length).toBeGreaterThan(850);
    for (const [id, channels] of Object.entries(polyOrigins)) {
      for (const channel of ['color', 'normal', 'roughness', 'height'] as const)
        expect(channels[channel]).toMatch(
          /^https:\/\/dl\.polyhaven\.org\/.*2k/i
        );
      const manifest = sourceFileManifest(
        `ph_${id}`,
        originals[`ph_${id}` as keyof typeof originals]
      );
      expect(manifest.kind).toBe('images');
    }
  });
  it('新来源可注册并选择正确模型', () => {
    const record = records.find(
      (record) =>
        record.id.startsWith('external:ph_') &&
        record.family === 'Fabric & Woven'
    );
    if (!record) throw new Error('缺少用于检查的织物');
    registerExternalMaterial(record as ExternalMaterial);
    expect(getExternalMaterial(record.id)?.name).toBe(record.name);
    expect(
      materialPresentation(record.id as ExternalMaterial['id']).shape
    ).toBe('clothing');
  });
});
