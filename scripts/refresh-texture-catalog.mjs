import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';
import materialOrigins from '../src/lib/textures/material-origin-records.ts';
import catalogDetails from '../src/lib/textures/catalog-material-details.ts';
import materialCategory from '../src/lib/textures/material-category.ts';
const { materialOriginRecords } = materialOrigins;
const { readableMaterialName } = catalogDetails;
const { materialCategoryFor } = materialCategory;

// 扩展只追加条目，保留现有名称、分类与来源文件，避免破坏用户现有选择。
const catalogRoot = resolve('src/lib/textures/catalog');
const previousMaterials = JSON.parse(await readFile(resolve(catalogRoot, 'materials.json'), 'utf8'))
  .map(({ uses, ...material }) => ({ ...material,
    category: materialCategoryFor(material.name, material.family, material.keywords) }));
const previousOrigins = Object.fromEntries(await Promise.all(
  ['poly-origins', 'voxel-origins', 'original-files', 'gl-origins'].map(async name =>
    [name, JSON.parse(await readFile(resolve(catalogRoot, `${name}.json`), 'utf8'))])
));

const headers = { 'User-Agent': 'AiTextureGenerator/1.0 (CC0 material browser)' };
async function readJson(url) {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(45000) });
  if (!response.ok) throw new Error(`素材目录 ${url} 返回 ${response.status}`);
  return response.json();
}
function familyFor(name) {
  const text = name.toLowerCase();
  if (/sci-fi|sci_fi|greeble|hull/.test(text)) return 'Metal';
  if (/leather|suede|hide/.test(text)) return 'Leather';
  if (/skin|scale|reptile/.test(text)) return 'Skin & Scales';
  if (/\bfur\b|feather|\bhair\b/.test(text)) return 'Coat & Feathers';
  if (/fabric|cloth|carpet|textile|knit|denim|wool|cotton|upholster|velvet|linen/.test(text)) return 'Fabric & Woven';
  if (/paper|cardboard|packaging/.test(text)) return 'Paper & Packaging';
  if (/bark|wood|timber|plank|parquet|plywood|veneer|cork|bamboo|fence|stem|log/.test(text)) return 'Wood';
  if (/metal|steel|iron|copper|brass|bronze|aluminium|aluminum|rust|chrome/.test(text)) return 'Metal';
  if (/plastic|rubber|foam|carbon/.test(text)) return 'Plastic, Rubber & Composites';
  if (/roof|asphalt|paving|pavement|cobble|road/.test(text)) return 'Road, Paving & Roof';
  if (/brick|masonry|block/.test(text)) return 'Brick & Block';
  if (/tile|ceramic|terracotta|porcelain/.test(text)) return 'Tile & Ceramic';
  if (/plaster|paint|wallpaper|stucco/.test(text)) return 'Plaster, Paint & Wallpaper';
  if (/concrete|cement|terrazzo/.test(text)) return 'Concrete & Terrazzo';
  if (/ground|soil|mud|dirt|grass|sand|snow|moss|gravel|forest|pebble|leaf|leaves|rocky/.test(text)) return 'Natural Ground';
  if (/ice|water|glass/.test(text)) return 'Glass, Ice & Water';
  if (/rock|stone|marble|granite|slate|cliff/.test(text)) return 'Stone & Rock';
  return 'Organic';
}
function record(id, name, words, metallic) {
  const namedFamily = familyFor(name);
  const family = namedFamily === 'Organic' ? familyFor(words) : namedFamily;
  return { id: `external:${id}`, asset: `external-${id}`, name, family, color: '#948a78', roughness: 0.6, metallic, keywords: words, direction: 'realistic', category: materialCategoryFor(name, family, words) };
}

const [ambient, poly, voxelTree, libraryCsvText, stylizedCsvText] = await Promise.all([
  readJson('https://ambientcg.com/api/v2/full_json?type=Material&limit=10000&include=downloadData'),
  readJson('https://api.polyhaven.com/assets?type=textures'),
  readJson('https://api.github.com/repos/Null-MC/Textureless/git/trees/main?recursive=1'),
  fetch('https://raw.githubusercontent.com/gendosplace/Material_Library/refs/heads/main/Material_Library_3JS.csv', { headers }).then((response) => {
    if (!response.ok) throw new Error(`3JS 材质目录返回 ${response.status}`);
    return response.text();
  }),
  fetch('https://raw.githubusercontent.com/gendosplace/Material_Library/refs/heads/main/StylizedTextures.csv', { headers }).then((response) => {
    if (!response.ok) throw new Error(`风格化素材目录返回 ${response.status}`);
    return response.text();
  }),
]);
if (!Array.isArray(ambient.foundAssets) || !poly || typeof poly !== 'object') throw new Error('素材目录返回格式不正确');
const ambientDownloads = new Map(ambient.foundAssets.map((asset) => [asset.assetId,
  Object.values(asset.downloadFolders ?? {}).flatMap(folder =>
    Object.values(folder.downloadFiletypeCategories ?? {}).flatMap(category => category.downloads ?? []))]));
function hasAmbientPreviewArchive(assetId) {
  return [1, 2].every(size => ['PNG', 'JPG'].some(format =>
    ambientDownloads.get(assetId)?.some(file => file.fileName === `${assetId}_${size}K-${format}.zip`)));
}
const materials = ambient.foundAssets.filter((asset) =>
  hasAmbientPreviewArchive(asset.assetId) && ['color', 'normal', 'roughness'].every((map) => asset.maps?.includes(map)))
  .map((asset) => ({...record(asset.assetId, readableMaterialName(asset.displayName, asset.tags), `${asset.displayName} ${asset.tags.join(' ')}`, asset.maps.includes('metalness'))}));
const cacheFolder = resolve(tmpdir(), 'texture-poly-files-cache');
await mkdir(cacheFolder, { recursive: true });
const queue = Object.entries(poly);
const polyOrigins = {};
const originalFiles = {};
let cursor = 0;
let checked = 0;
const missing = [];
await Promise.all(Array.from({ length: 4 }, async () => {
  while (cursor < queue.length) {
    const [id, asset] = queue[cursor++];
    const cacheFile = resolve(cacheFolder, `${id}.json`);
    let files;
    try { files = JSON.parse(await readFile(cacheFile, 'utf8')); }
    catch (error) { if (error.code !== 'ENOENT') throw error; files = await readJson(`https://api.polyhaven.com/files/${id}`); await writeFile(cacheFile, JSON.stringify(files)); }
    const maps = { color: files.diff ?? files.Diffuse, normal: files.nor_gl, roughness: files.rough ?? files.Rough, height: files.disp ?? files.Displacement };
    if (Object.values(maps).every((map) => map?.['2k']?.png || map?.['2k']?.jpg)) {
      const metalFormats = (files.Metal ?? files.metal)?.['2k'];
      const metallic = Boolean(metalFormats?.png ?? metalFormats?.jpg);
      polyOrigins[id] = Object.fromEntries(Object.entries(maps).map(([channel, versions]) => [channel, (versions['2k'].png ?? versions['2k'].jpg).url]));
      if (metallic) polyOrigins[id].metalness = (metalFormats.png ?? metalFormats.jpg).url;
      const aoFormats = (files.ao ?? files.AO)?.['2k'];
      if (aoFormats?.png ?? aoFormats?.jpg) polyOrigins[id].occlusion = (aoFormats.png ?? aoFormats.jpg).url;
      originalFiles[`ph_${id}`] = Object.entries(files).flatMap(([map, versions]) => {
        if (['blend', 'gltf', 'mtlx'].includes(map)) return [];
        const formats = versions?.['2k'];
        const file = formats?.png ?? formats?.jpg ?? formats?.exr ?? formats?.tif;
        return file?.url ? [{ name: decodeURIComponent(new URL(file.url).pathname.split('/').at(-1)), url: file.url }] : [];
      });
      materials.push(record(`ph_${id}`, asset.name, [...(asset.tags ?? []), ...(asset.categories ?? [])].join(' '), metallic));
    } else missing.push(id);
    checked++;
    if (checked % 100 === 0) console.log(`已检查 Poly Haven ${checked}/${queue.length}`);
  }
}));
const voxelFolders = new Map();
for (const file of voxelTree.tree ?? []) {
  const match = /^src\/assets\/minecraft\/textures\/block\/([^/]+)\/([^/]+\.png)$/.exec(file.path);
  if (match) { if (!voxelFolders.has(match[1])) voxelFolders.set(match[1], new Set()); voxelFolders.get(match[1]).add(match[2]); }
}
const voxelOrigins = {};
for (const [id, files] of voxelFolders) {
  if (!/^[a-z][a-z0-9_]*$/i.test(id)) continue;
  if (!['color.png','normal.png','height.png','smooth.png'].every((name)=>files.has(name)) || files.has('opacity.png')) continue;
  const name = id.replaceAll('_',' ').replace(/\b\w/g, (letter)=>letter.toUpperCase());
  const family = familyFor(name);
  const metallic = files.has('metalness.png');
  if (family === 'Metal' && !metallic) continue;
  const base = `https://raw.githubusercontent.com/Null-MC/Textureless/main/src/assets/minecraft/textures/block/${id}/`;
  voxelOrigins[id] = { color: base+'color.png', normal: base+'normal.png', height: base+'height.png', roughness: base+'smooth.png', ...(metallic ? {metalness: base+'metalness.png'} : {}) };
  originalFiles[`vx_${id}`] = [...files].map(name => ({ name, url: base + name }));
  materials.push({ ...record(`vx_${id}`, name, `voxel pixel blocks minecraft ${id.replaceAll('_',' ')}`, metallic), direction: 'voxel' });
}
// gendosplace/Material_Library 3JS CSV：作者全库（CC0，写实 + 风格化混合），
// 贴图是 Google Drive 直链，按需拉取不占存储。与已注册游戏材质按 basecolor
// 去重；Sci-fi/Stylized 命名归入对应艺术方向，其余归现实。
if (!libraryCsvText.startsWith('Thumbnail,')) throw new Error('3JS 材质目录格式不正确');
const libraryLines = libraryCsvText.trim().split(/\r?\n/);
const libraryFields = libraryLines.shift().split(',');
const libraryRows = libraryLines.map(line => Object.fromEntries(line.split(',').map((value, index) => [libraryFields[index], value])));
const registeredColors = new Set(Object.values(materialOriginRecords).map((origins) => origins.color));
const glOrigins = {};
const glEntryFromRow = (row) => ({
  color: row.basecolor,
  normal: row.normal,
  height: row.height,
  roughness: row.roughness,
  ...(row.metallic ? { metalness: row.metallic } : {}),
  ...(row.ambientOcclusion ? { occlusion: row.ambientOcclusion } : {}),
  thumbnail: row.Thumbnail || row.basecolor,
});
const glChannels = ['basecolor', 'normal', 'ambientOcclusion', 'height', 'roughness', 'metallic', 'opacity'];
for (const row of libraryRows) {
  // 高度图是位移功能的核心，缺 normal/height 的行直接跳过，维持素材质量线。
  if (!row.basecolor || !row.normal || !row.height || registeredColors.has(row.basecolor)) continue;
  const id = `gl_${row['Material Name'].replaceAll(/[^A-Za-z0-9_]/g, '_')}`;
  if (glOrigins[id]) continue;
  const name = row['Material Name'].replaceAll('_', ' ');
  const material = record(id, name, `${name} ${/^Stylized_/.test(row['Material Name']) ? 'stylized painted game 风格化 手绘 游戏' : /^(Sci|Greeble|Circuit|Solar)/.test(row['Material Name']) ? 'sci-fi 科幻 太空' : 'realistic pbr 写实'}`, Boolean(row.metallic));
  material.direction = /^Stylized_/.test(row['Material Name']) ? 'stylized-pbr' : /^(Sci|Greeble|Circuit|Solar)/.test(row['Material Name']) ? 'sci-fi' : 'realistic';
  materials.push(material);
  glOrigins[id] = glEntryFromRow(row);
  originalFiles[id] = glChannels.filter((channel) => row[channel]).map((channel) => ({name: `${row['Material Name']}_${channel}.png`, url: row[channel]}));
}
// stylizedtextures.com 官方清单（同一作者整理，CC0）：补收 3JS 目录缺失的
// 风格化条目（如 Stylized_Book_001 等只有这份清单带全通道的素材）。
if (!stylizedCsvText.startsWith('Thumbnail,')) throw new Error('风格化素材目录格式不正确');
const stylizedLines = stylizedCsvText.trim().split(/\r?\n/);
const stylizedFields = stylizedLines.shift().split(',');
const stylizedRows = stylizedLines.map(line => Object.fromEntries(line.split(',').map((value, index) => [stylizedFields[index], value])));
let stylizedAdded = 0;
for (const row of stylizedRows) {
  if (!row.basecolor || !row.normal || !row.height) continue;
  const id = `gl_${row['Material Name'].replaceAll(/[^A-Za-z0-9_]/g, '_')}`;
  if (glOrigins[id]) continue;
  const name = row['Material Name'].replaceAll('_', ' ');
  const material = record(id, name, `${name} stylized painted game 风格化 手绘 游戏`, Boolean(row.metallic));
  material.direction = 'stylized-pbr';
  materials.push(material);
  glOrigins[id] = glEntryFromRow(row);
  originalFiles[id] = glChannels.filter((channel) => row[channel]).map((channel) => ({name: `${row['Material Name']}_${channel}.png`, url: row[channel]}));
  stylizedAdded++;
}
// cgbookcase.com（作者 Dorian Zgraggen，主页声明 free for any purpose）：
// 元数据来自站方公开 API /api/textures，逐款下载参数由 fetch-cgbookcase-manifest.mjs
// 预抓缓存（cgbookcase-origins.json）。zip 直链引用官方 CDN，不占存储。
const cgbookcase = JSON.parse(await readFile(resolve('src/lib/textures/catalog/cgbookcase-origins.json'), 'utf8'));
let cgAdded = 0;
const cgSlugs = new Set();
for (const entry of cgbookcase.materials) {
  // verify-cgbookcase-zips.mjs 探测过 1K 包：无 zipName 的 8 款（3d-cube-tiles 等）
  // 没有可用的 1K 打包，跳过不接入。
  if (!entry.zipName || !entry.files.includes('Base_Color') || !entry.files.includes('Normal')) continue;
  const id = `cg_${entry.slug.replaceAll('-', '_')}`;
  if (cgSlugs.has(id)) continue;
  cgSlugs.add(id);
  // 站方 API 标了 Metallic 的款在 zip 里也常无金属贴图，金属开关保守置否。
  const material = record(id, entry.name, [...entry.tags ?? [], ...entry.categories ?? [], ...entry.colors ?? []].join(' '), false);
  material.direction = 'realistic';
  materials.push(material);
  cgAdded++;
}
// sharetextures.com（全站 CC0）：元数据来自站方公开 API（fetch-sharetextures-manifest.mjs
// 预抓），zip 打包可用分辨率由 verify-sharetextures-zips.mjs 探测。zip 直链引用官方
// CDN，不占存储。站方标注 metallic 通道的款按金属材质接入。
const sharetextures = JSON.parse(await readFile(resolve('src/lib/textures/catalog/sharetextures-origins.json'), 'utf8'));
let stAdded = 0;
const stSlugs = new Set();
for (const entry of sharetextures.materials) {
  if (!entry.resolution) continue;
  // slug 混用连字符/下划线，资产名不允许连字符，统一 - → _ 归一成 id。
  const id = `st_${entry.slug.replaceAll('-', '_')}`;
  if (stSlugs.has(id)) continue;
  stSlugs.add(id);
  const material = record(id, entry.name, [...entry.tags ?? [], entry.category ?? ''].join(' '), entry.channels.includes('metallic'));
  material.direction = 'realistic';
  materials.push(material);
  stAdded++;
}
const textureCan = JSON.parse(await readFile(resolve(catalogRoot, 'texturecan-origins.json'), 'utf8'));
for (const entry of textureCan.materials) {
  // 这三款已经在首页内置材质中接入，避免同一份图片重复收录。
  if ([574, 610, 114].includes(entry.pageId)) continue;
  const material = record(`tc_${entry.slug}`, entry.name.replace(/\s+Texture$/i, ''), entry.tags.join(' '),
    entry.files.some(file => /metallic|metalness/i.test(file)));
  if (/stylized|hand.?paint/i.test(`${entry.name} ${entry.tags.join(' ')}`)) material.direction = 'stylized-pbr';
  materials.push(material);
}
const lazyTextures = JSON.parse(await readFile(resolve(catalogRoot, 'lazytextures-origins.json'), 'utf8'));
for (const entry of lazyTextures.materials) {
  const id = `lt_${entry.name.replaceAll(/[^A-Za-z0-9_]/g, '_')}`;
  const name = entry.name.replaceAll('_', ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([A-Za-z])(\d)/g, '$1 $2');
  materials.push(record(id, name, [entry.category, ...entry.tags].join(' '),
    entry.files.some(file => /metallic|metalness/i.test(file.name))));
}
const existingIds = new Set(previousMaterials.map(material => material.id));
const names = new Set(previousMaterials.map(material => material.name.toLowerCase()));
const additions = [];
for (const material of materials) {
  if (existingIds.has(material.id)) continue;
  existingIds.add(material.id);
  const baseName = material.name;
  let number = 1;
  while (names.has(material.name.toLowerCase()))
    material.name = `${baseName} · ${String(++number).padStart(2, '0')}`;
  names.add(material.name.toLowerCase());
  additions.push(material);
}
const retainedMaterials = previousMaterials.filter(material => {
  const asset = material.asset.slice('external-'.length);
  return !ambientDownloads.has(asset) || hasAmbientPreviewArchive(asset);
});
materials.splice(0, materials.length, ...retainedMaterials, ...additions);
materials.sort((a,b) => a.name.localeCompare(b.name));
const output = resolve('src/lib/textures/catalog/materials.json');
await mkdir(resolve('src/lib/textures/catalog'), { recursive: true });
await writeFile(output, JSON.stringify(materials));
await writeFile(resolve(catalogRoot, 'poly-origins.json'), JSON.stringify({ ...polyOrigins, ...previousOrigins['poly-origins'] }));
await writeFile(resolve(catalogRoot, 'voxel-origins.json'), JSON.stringify({ ...voxelOrigins, ...previousOrigins['voxel-origins'] }));
const channelNames = { color: 'Color', normal: 'NormalGL', height: 'Height', roughness: 'Roughness', metalness: 'Metalness' };
for (const [id, origins] of Object.entries(materialOriginRecords)) {
  const row = stylizedRows.find(row => row.basecolor === origins.color);
  if (row) {
    originalFiles[id] = ['basecolor','normal','ambientOcclusion','height','roughness','metallic','opacity'].filter(channel => row[channel]).map(channel => ({name: `${row['Material Name']}_${channel}.png`, url: row[channel]}));
  } else if (id.startsWith('Voxel')) {
    const block = /\/block\/([^/]+)\//.exec(origins.color)?.[1];
    const blockFiles = voxelFolders.get(block);
    if (blockFiles) {
      const root = origins.color.slice(0, origins.color.lastIndexOf('/') + 1);
      originalFiles[id] = [...blockFiles].map(name => ({name, url: root + name}));
    }
  }
  if (!originalFiles[id]) originalFiles[id] = Object.entries(channelNames).filter(([channel]) => origins[channel]).map(([channel, name]) => ({name: `${id}_${name}.png`, url: origins[channel]}));
}
await writeFile(resolve(catalogRoot, 'original-files.json'), JSON.stringify({ ...originalFiles, ...previousOrigins['original-files'] }));
await writeFile(resolve(catalogRoot, 'gl-origins.json'), JSON.stringify({ ...glOrigins, ...previousOrigins['gl-origins'] }));
console.log(JSON.stringify({ previous: previousMaterials.length, added: additions.length,
  addedByProvider: Object.fromEntries(['tc_', 'lt_', 'ph_', 'cg_', 'st_', 'gl_', 'vx_'].map(prefix =>
    [prefix, additions.filter(material => material.id.startsWith(`external:${prefix}`)).length])) }));
console.log(JSON.stringify({
  ambient: materials.filter(entry => !/^external-(ph_|vx_|gl_|cg_|st_|tc_|lt_)/.test(entry.asset)).length,
  poly: materials.filter(entry => entry.asset.startsWith('external-ph_')).length,
  cgbookcase: cgAdded,
  sharetextures: stAdded,
  textureCan: materials.filter(entry => entry.asset.startsWith('external-tc_')).length,
  lazyTextures: materials.filter(entry => entry.asset.startsWith('external-lt_')).length,
  glStylized: Object.keys(glOrigins).filter(id => /^gl_(Stylized_|Sci)/.test(id)).length,
  glTotal: Object.keys(glOrigins).length,
  stylizedAdded,
  skippedIncompletePoly: missing.length,
  total: materials.length,
}));
