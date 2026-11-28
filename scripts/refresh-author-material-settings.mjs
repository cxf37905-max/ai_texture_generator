import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { tmpdir } from 'node:os';
import { readBlenderSettings } from '../src/lib/textures/read-blender-settings.ts';
import { ambientWebsiteSettings } from '../src/lib/textures/website-preview-settings.ts';

const records = JSON.parse(
  await readFile(resolve('src/lib/textures/catalog/materials.json'), 'utf8')
);
const target = resolve('src/lib/textures/catalog/author-settings.json');
const cacheDirectory = join(tmpdir(), 'texture-author-project-cache');
await mkdir(cacheDirectory, { recursive: true });
const catalog = {};
const failures = [];
const readJson = async (url) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(45000) });
  if (!response.ok)
    throw new Error(`来源清单请求失败：${response.status} ${url}`);
  return response.json();
};
const ambient = await readJson(
  'https://ambientcg.com/api/v2/full_json?type=Material&limit=10000'
);
const assets = new Map(
  ambient.foundAssets.map((asset) => [asset.assetId, asset])
);
let ambientCount = 0;
for (const record of records.filter(
  (record) =>
    !record.id.startsWith('external:ph_') &&
    !record.id.startsWith('external:vx_')
)) {
  const asset = record.id.slice(9);
  const preview = assets.get(asset)?.previewLinks;
  try {
    const settings = await ambientWebsiteSettings(preview);
    if (settings) {
      catalog[asset] = { basis: 'website-preview', settings };
      ambientCount++;
    } else failures.push({ asset, reason: '来源未公开可读取的网页预览参数' });
  } catch (error) {
    failures.push({ asset, reason: error.message });
  }
}
console.log(`已读取网页默认参数：${ambientCount} 套`);
const poly = records.filter((record) => record.id.startsWith('external:ph_'));
let next = 0,
  completed = 0;
await Promise.all(
  Array.from({ length: 6 }, async () => {
    while (next < poly.length) {
      const record = poly[next++],
        asset = record.id.slice(12);
      try {
        const projectFile = join(cacheDirectory, `${asset}.blend`);
        let bytes;
        try {
          bytes = new Uint8Array(await readFile(projectFile));
        } catch (error) {
          if (error.code !== 'ENOENT') throw error;
          let manifest;
          try {
            manifest = JSON.parse(
              await readFile(
                join(tmpdir(), 'texture-poly-files-cache', `${asset}.json`),
                'utf8'
              )
            );
          } catch (error) {
            if (error.code !== 'ENOENT') throw error;
            manifest = await readJson(
              `https://api.polyhaven.com/files/${asset}`
            );
          }
          const file = manifest.blend?.['2k']?.blend;
          if (!file?.url) throw new Error('来源没有公开2K作者工程');
          const response = await fetch(file.url, {
            signal: AbortSignal.timeout(90000),
          });
          if (!response.ok)
            throw new Error(`作者工程请求失败：${response.status}`);
          bytes = new Uint8Array(await response.arrayBuffer());
          await writeFile(projectFile, bytes);
        }
        catalog[`ph_${asset}`] = {
          basis: 'author-project',
          settings: readBlenderSettings(bytes),
        };
      } catch (error) {
        failures.push({ asset: `ph_${asset}`, reason: error.message });
      }
      completed++;
      if (completed % 100 === 0)
        console.log(`已核对作者工程：${completed}/${poly.length}`);
    }
  })
);
await writeFile(
  target,
  JSON.stringify(
    Object.fromEntries(
      Object.entries(catalog).sort(([a], [b]) => a.localeCompare(b))
    )
  ) + '\n'
);
await writeFile(
  join(tmpdir(), 'texture-author-settings-unavailable.json'),
  JSON.stringify(failures, null, 2)
);
console.log(
  JSON.stringify({
    available: Object.keys(catalog).length,
    ambient: ambientCount,
    poly: Object.keys(catalog).length - ambientCount,
    unavailable: failures.length,
    voxelWithoutWebsiteSettings: records.filter((record) =>
      record.id.startsWith('external:vx_')
    ).length,
  })
);
