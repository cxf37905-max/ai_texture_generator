import { afterEach, expect, it, vi } from 'vitest';
import { ambientMaterialArchive } from '@/lib/textures/ambient-material-archive';
import { polyMaterialManifest } from '@/lib/textures/poly-material-manifest';
import { sourceFileManifest } from '@/lib/textures/source-file-manifest';
import originalFiles from '@/lib/textures/catalog/original-files.json';

afterEach(() => vi.unstubAllGlobals());

function ambientFiles(names: string[]) {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      Response.json({
        foundAssets: [
          {
            assetId: 'Bricks001',
            downloadFolders: {
              default: {
                downloadFiletypeCategories: {
                  zip: { downloads: names.map((fileName) => ({ fileName })) },
                },
              },
            },
          },
        ],
      })
    )
  );
}

it('深红砖只有JPG时读取实际2K-JPG包，不猜不存在的PNG地址', async () => {
  ambientFiles(['Bricks001_1K-JPG.zip', 'Bricks001_2K-JPG.zip']);
  expect(await ambientMaterialArchive('Bricks001', 2048)).toContain(
    'Bricks001_2K-JPG.zip'
  );
});
it('有实际2K-PNG时优先使用，无2K则不冒充2K', async () => {
  ambientFiles(['Bricks001_2K-JPG.zip', 'Bricks001_2K-PNG.zip']);
  expect(await ambientMaterialArchive('Bricks001', 2048)).toContain(
    '2K-PNG.zip'
  );
  ambientFiles(['Bricks001_1K-JPG.zip']);
  await expect(ambientMaterialArchive('Bricks001', 2048)).rejects.toThrow(
    'no 2K'
  );
});
it('Poly Haven按实际清单取图，保留额外遮蔽及合并图', async () => {
  const catalog = Object.fromEntries(
    ['diff', 'nor_gl', 'disp', 'rough', 'ao', 'arm'].map((type) => [
      type,
      {
        '2k': { jpg: { url: `https://dl.polyhaven.org/test_${type}_2k.jpg` } },
      },
    ])
  );
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(catalog)));
  const result = await polyMaterialManifest('test', 2048);
  expect(result.kind).toBe('images');
  if (result.kind !== 'images') throw new Error('清单类型错误');
  expect(result.files).toHaveLength(6);
  expect(result.channels.occlusion?.url).toContain('_ao_');
  expect(result.channels.color?.url).toContain('.jpg');
});
it('现有全部直连来源清单都保留完整图片，不限制固定五张', () => {
  for (const [asset, files] of Object.entries(originalFiles)) {
    const manifest = sourceFileManifest(asset, files);
    expect(manifest.kind).toBe('images');
    if (manifest.kind === 'images')
      expect(manifest.files).toHaveLength(files.length);
  }
});
