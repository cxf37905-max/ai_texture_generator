// 抓取 sharetextures.com 全量材质清单：官方 API 给元数据与各通道预览图 key，
// 逐款详情页提供真实 zip 直链（站方 zip 命名不规则且分 Share-Textures /
// ST-Premium 两种路径，不能从 slug 推导，必须实抓）。
// 产物: src/lib/textures/catalog/sharetextures-origins.json   （运行时用）
//       系统临时目录中的 texture-catalog-detail-cache/sharetextures-detail-cache.json（增量抓取缓存）
// 说明: 该站素材为 CC0（站点明确声明），详情页抓取仅读取公开 HTML 中的下载链接。
import { writeFile, readFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';

const API = 'https://api2.sharetextures.com/api/v0/for-frontend/items';
const ORIGINS_PATH = resolve('src/lib/textures/catalog/sharetextures-origins.json');
const CACHE_FOLDER = resolve(tmpdir(), 'texture-catalog-detail-cache');
const CACHE_PATH = resolve(CACHE_FOLDER, 'sharetextures-detail-cache.json');
const previous = JSON.parse(await readFile(ORIGINS_PATH, 'utf8'));
const previousBySlug = new Map(previous.materials.map(entry => [entry.slug, entry]));

const UA = 'AiTextureGenerator/1.0 (CC0 material browser; +local dev)';
const PER_PAGE = 500;

async function fetchText(url) {
  const response = await fetch(url, {
    headers: { 'User-Agent': UA },
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(`${url} 返回 ${response.status}`);
  return response.text();
}

// 翻页拉全量：perPage=500 时约 5 页，直到取满 totalCount。
const allItems = [];
let page = 1;
let totalCount = 0;
for (;;) {
  const response = await fetch(
    `${API}?page=${page}&perPage=${PER_PAGE}&sortBy=most_recent`,
    { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: AbortSignal.timeout(45000) }
  );
  if (!response.ok) throw new Error(`items API 第 ${page} 页返回 ${response.status}`);
  const body = await response.json();
  if (!body.success || !Array.isArray(body.data?.items))
    throw new Error(`items API 第 ${page} 页格式不正确`);
  totalCount = body.data.pagination.totalCount;
  allItems.push(...body.data.items);
  console.log(`第 ${page}/${body.data.pagination.totalPage} 页，累计 ${allItems.length}/${totalCount}`);
  if (allItems.length >= totalCount || page >= body.data.pagination.totalPage) break;
  page++;
}
if (allItems.length < totalCount) throw new Error(`拉取不完整: ${allItems.length}/${totalCount}`);

// 只要完整 PBR 贴图（basecolor+normal），排除 3D 模型与未登录拿不到的早访问款。
// tiles 的 objectKey 形如 u/teak_2_basecolor.webp，通道名即 zipBase 后的段落。
// 站方通道命名大小写与拼写不统一（ao/AO/ambientOcclusion、baseColor、diffuse），
// 统一归并到 zip 内实际使用的通道名，无法识别的忽略。
const channelAliases = [
  [/^(basecolor|base_color|albedo|diffuse|diff|colou?r)$/, 'basecolor'],
  [/^normal(_opengl)?$/, 'normal'],
  [/^(height|displacement|disp\d*)$/, 'height'],
  [/^rough(ness)?$/, 'roughness'],
  [/^(ambientocclusion|occlusion|ao)$/, 'ambientocclusion'],
  [/^(metallic|metalness|metal)$/, 'metallic'],
  [/^(opacity|alpha|transparency)$/, 'opacity'],
  [/^(emissive|emission)$/, 'emissive'],
];
function normalizeChannel(key) {
  if (!key || !/\.(webp|png|jpe?g)$/i.test(key)) return null;
  const stem = key.replace(/^u\//i, '').replace(/\.(webp|png|jpe?g)$/i, '');
  const last = stem.split(/[_.]/).pop().toLowerCase();
  return channelAliases.find(([pattern]) => pattern.test(last))?.[1] ?? null;
}

// 缓存：详情页抓取较慢，允许增量重跑。
let cached = {};
try {
  cached = JSON.parse(await readFile(CACHE_PATH, 'utf8'));
} catch { /* 首次运行无缓存 */ }

function parseDetailPage(html) {
  // zip 形如 {domain}/file/Share-Textures/anigre_1-4K.zip 或 /file/ST-Premium/xxx-4K.zip。
  // 记去掉 -{res}K.zip 后缀的路径前缀与可用分辨率档位。
  const zips = [...html.matchAll(
    /https:\/\/files\.sharetextures\.com\/file\/(.+?)-(\d+)K\.zip/g
  )].map((match) => ({ path: match[1], resolution: Number(match[2]) }));
  const byPath = new Map();
  for (const zip of zips) {
    if (!byPath.has(zip.path)) byPath.set(zip.path, new Set());
    byPath.get(zip.path).add(zip.resolution);
  }
  // 同一路径族（同 base 不同前缀）极端少见，取分辨率档最多的一族。
  const best = [...byPath.entries()].sort((a, b) => b[1].size - a[1].size)[0];
  return best
    ? { zipPath: best[0], resolutions: [...best[1]].sort((a, b) => b - a) }
    : { zipPath: null, resolutions: [] };
}

const eligible = allItems.filter((item) => {
  if (item.itemType?.slug !== 'textures' || item.isEarlyAccess) return false;
  const channels = [...new Set((item.tiles ?? []).map((tile) => normalizeChannel(tile.originalObjectKey)).filter(Boolean))];
  return channels.includes('basecolor') && channels.includes('normal');
});
const pending = eligible.filter((item) => !cached[item.slug]);
console.log(`API 全量 ${allItems.length} 条，可接入 ${eligible.length} 条，需抓详情页 ${pending.length} 款（已缓存 ${eligible.length - pending.length}）`);

let cursor = 0;
let failed = 0;
async function worker() {
  while (cursor < pending.length) {
    const item = pending[cursor++];
    try {
      const html = await fetchText(`https://www.sharetextures.com/textures/${item.category?.slug ?? 'textures'}/${item.slug}`);
      cached[item.slug] = parseDetailPage(html);
    } catch (error) {
      failed++;
      console.warn(`跳过 ${item.slug}: ${error.message}`);
    }
    if (cursor % 100 === 0) console.log(`进度 ${cursor}/${pending.length}`);
  }
}
await Promise.all(Array.from({ length: 8 }, worker));
await mkdir(CACHE_FOLDER, { recursive: true });
await writeFile(CACHE_PATH, `${JSON.stringify(cached)}\n`);

// 合成 origins：slug → { zipPath, resolutions, channels, ... }
const materials = [];
const seen = new Set();
for (const item of eligible) {
  if (!item.slug || seen.has(item.slug)) continue;
  seen.add(item.slug);
  const channels = [...new Set((item.tiles ?? []).map((tile) => normalizeChannel(tile.originalObjectKey)).filter(Boolean))];
  const detail = cached[item.slug];
  if (!detail) continue;
  materials.push({
    slug: item.slug,
    name: item.title,
    zipPath: detail.zipPath,
    resolutions: detail.resolutions,
    preview: item.previewImage1?.originalObjectKey ?? null,
    thumb: item.previewImage1?.thumbObjectKey ?? null,
    channels,
    category: item.category?.slug ?? null,
    tags: (item.tagDetails ?? []).map((tag) => tag.name),
    // verify-sharetextures-zips.mjs HEAD 核验后的可用最高分辨率；0 = 无可用打包
    resolution: previousBySlug.get(item.slug)?.zipPath === detail.zipPath
      ? previousBySlug.get(item.slug)?.resolution ?? 0
      : 0,
  });
}
for (const entry of previous.materials)
  if (!materials.some(material => material.slug === entry.slug)) materials.push(entry);
materials.sort((a, b) => a.slug.localeCompare(b.slug));
await mkdir(resolve('src/lib/textures/catalog'), { recursive: true });
await writeFile(ORIGINS_PATH, `${JSON.stringify({ materials }, null, 2)}\n`);
console.log(`完成: ${materials.length} 条写入 sharetextures-origins.json，详情页失败 ${failed}`);
const channelCounts = {};
for (const material of materials)
  for (const channel of material.channels)
    channelCounts[channel] = (channelCounts[channel] ?? 0) + 1;
console.log(`通道分布: ${JSON.stringify(channelCounts)}`);
