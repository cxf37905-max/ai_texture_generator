// 通过官方公开接口读取材质清单。只接入浏览器能直接读取的完整原图组。
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import sourceMaterialMaps from '../src/lib/textures/source-material-maps.ts';

const { identifyMaterialMap } = sourceMaterialMaps;

const api = 'https://lazytextures.net:3000';
const cacheRoot = resolve(tmpdir(), 'codex-lazytextures-catalog-cache');
await mkdir(cacheRoot, { recursive: true });
async function readJson(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(45000) });
  if (!response.ok) throw new Error(`${url} 返回 ${response.status}`);
  const body = await response.json();
  if (!body.success) throw new Error(`${url} 返回失败：${body.error}`);
  return body;
}
const previews = [];
for (let offset = 0; ;) {
  const page = await readJson(`${api}/previews-paginated/materials?offset=${offset}&limit=100`);
  if (!Array.isArray(page.data)) throw new Error('LazyTextures 材质目录格式错误');
  previews.push(...page.data);
  if (!page.pagination.hasMore) {
    if (previews.length !== page.pagination.total) throw new Error('LazyTextures 目录读取不完整');
    break;
  }
  if (page.pagination.nextOffset <= offset) throw new Error('LazyTextures 翻页没有前进');
  offset = page.pagination.nextOffset;
}
const materials = [];
const skipped = [];
let next = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (next < previews.length) {
    const preview = previews[next++];
    const path = resolve(cacheRoot, `${encodeURIComponent(preview.name)}.json`);
    let detail;
    try { detail = JSON.parse(await readFile(path, 'utf8')); }
    catch (error) {
      if (error.code !== 'ENOENT') throw error;
      detail = (await readJson(`${api}/Asset/materials/${encodeURIComponent(preview.name)}`)).data;
      await writeFile(path, JSON.stringify(detail));
    }
    const versions = Object.entries(detail.textures ?? {}).sort(([a], [b]) => parseInt(a) - parseInt(b));
    let selected;
    for (const [resolution, channels] of versions) {
      const files = Object.values(channels).flat();
      if (!files.length || files.some(file => !/\.(png|jpe?g|webp)$/i.test(file.name))) continue;
      const roles = new Set(files.map(file => identifyMaterialMap(file.name).channel));
      if (!['color', 'normal', 'height', 'roughness'].every(role => roles.has(role))) continue;
      selected = { resolution, files: files.map(file => ({ name: file.name, url: new URL(file.path, api).href })) };
      break;
    }
    if (!selected) { skipped.push(preview.name); continue; }
    materials.push({ name: detail.name, category: detail.category, tags: detail.tags ?? [],
      thumbnail: new URL(detail.preview.path, api).href, ...selected });
    if (next % 50 === 0) console.log(`LazyTextures 已检查 ${next}/${previews.length}，可用 ${materials.length}`);
  }
}));
materials.sort((a, b) => a.name.localeCompare(b.name));
await writeFile(resolve('src/lib/textures/catalog/lazytextures-origins.json'), JSON.stringify({ materials }));
await writeFile(resolve(cacheRoot, 'skipped.json'), JSON.stringify(skipped, null, 2));
console.log(JSON.stringify({ provider: 'LazyTextures', checked: previews.length, usable: materials.length, unsupportedOriginalFormats: skipped.length }));
