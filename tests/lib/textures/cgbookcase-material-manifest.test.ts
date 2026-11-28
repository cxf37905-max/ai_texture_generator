import catalog from '@/lib/textures/catalog/materials.json';
import origins from '@/lib/textures/catalog/cgbookcase-origins.json';
import { cgbookcaseArchiveManifest } from '@/lib/textures/cgbookcase-material-manifest';
import { expect, it } from 'vitest';

it('全部在用的 CGBookcase 素材只选择已核验的预览包，不误取 3K 至 8K', () => {
  for (const material of catalog.filter((entry) =>
    entry.asset.startsWith('external-cg_')
  )) {
    const asset = material.asset.slice('external-'.length);
    const origin = origins.materials.find(
      (entry) => entry.slug === asset.slice(3).replaceAll('_', '-')
    );
    if (!origin || !('previewArchives' in origin) || !origin.previewArchives)
      throw new Error(`缺少预览包核验：${asset}`);
    for (const size of [1024, 2048] as const) {
      const { url } = cgbookcaseArchiveManifest(asset, size);
      const filename = url.split('/').at(-1)!;
      expect(Object.values(origin.previewArchives), asset).toContain(filename);
      expect(filename, asset).toMatch(
        size === 1024 ? /_1K\.zip$/ : /_[12]K\.zip$/
      );
    }
  }
});

it('2K 在原站缺失时使用已核验存在的 1K，不猜地址或跳到 4K', () => {
  expect(cgbookcaseArchiveManifest('cg_paving_12', 2048).url).toMatch(
    /Paving12_1K\.zip$/
  );
  expect(cgbookcaseArchiveManifest('cg_galvanized_steel_02', 2048).url).toMatch(
    /GalvanizedSteel02_MR_1K\.zip$/
  );
});
