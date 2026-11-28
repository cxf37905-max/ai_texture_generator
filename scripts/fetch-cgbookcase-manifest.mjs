// 抓取 cgbookcase 全量材质清单：公开 API 元数据 + 逐款详情页的下载参数与渲染缩略图。
// 产物: src/lib/textures/catalog/cgbookcase-origins.json   （运行时用，仅含清单）
//       系统临时目录中的 texture-catalog-detail-cache/cgbookcase-detail-cache.json（增量抓取缓存）
// 说明: 该站素材为 CC0（站点明确声明），详情页抓取仅读取公开 HTML 中的下载链接参数。
import { writeFile, readFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';

const UA = 'AiTextureGenerator/1.0 (CC0 material browser; +local dev)';
const ORIGINS_PATH = resolve('src/lib/textures/catalog/cgbookcase-origins.json');
const CACHE_FOLDER = resolve(tmpdir(), 'texture-catalog-detail-cache');
const CACHE_PATH = resolve(CACHE_FOLDER, 'cgbookcase-detail-cache.json');
const previous = JSON.parse(await readFile(ORIGINS_PATH, 'utf8'));
const previousBySlug = new Map(previous.materials.map(entry => [entry.slug, entry]));

async function fetchText(url) {
  const response = await fetch(url, {
    headers: { 'User-Agent': UA },
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error(`${url} 返回 ${response.status}`);
  return response.text();
}

// 1) 公开元数据 API
const apiRaw = await fetchText('https://www.cgbookcase.com/api/textures');
const catalog = JSON.parse(apiRaw);
if (!Array.isArray(catalog) || catalog.length < 500)
  throw new Error(`cgbookcase API 返回异常条数: ${catalog?.length}`);
// 只接完整 PBR 材质：必须有颜色与法线，排除空 files 的合集与纯变体包
const eligible = catalog.filter(
  (item) => item.files?.includes('Base_Color') && item.files?.includes('Normal')
);
console.log(`API 全量 ${catalog.length} 条，可接入 ${eligible.length} 条`);

// 2) 缓存：详情页抓取较慢，允许增量重跑
let cached = {};
try {
  cached = JSON.parse(await readFile(CACHE_PATH, 'utf8'));
} catch { /* 首次运行无缓存 */ }
// 兼容早期把缓存嵌在 origins.json 里的版本
if (!Object.keys(cached).length) {
  try {
    const legacy = JSON.parse(await readFile(ORIGINS_PATH, 'utf8'));
    if (legacy.pages) cached = legacy.pages;
  } catch { /* 无历史文件 */ }
}

function slugify(title) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function parseDetailPage(html, slug) {
  const thanks = [...html.matchAll(
    /thanks\?t=([^"'&]+)&amp;?r=(\d+)&amp?;u=([^"'&]+)/g
  )].map((m) => ({ zipFile: m[1], resolution: Number(m[2]), baseName: m[3] }));
  const renders = [
    ...new Set(
      [...html.matchAll(/(https:\/\/cgbookcase\.b-cdn\.net\/[^"']*_render_default\.jpg)/g)].map((m) => m[1])
    ),
  ];
  if (!thanks.length && !renders.length)
    throw new Error(`详情页无下载参数: ${slug}`);
  return { thanks, render: renders[0] ?? null };
}

const pending = eligible.filter((item) => {
  const slug = slugify(item.title);
  return !cached[slug];
});
console.log(`需要抓取详情页 ${pending.length} 款（已缓存 ${eligible.length - pending.length}）`);

let cursor = 0;
let failed = 0;
async function worker() {
  while (cursor < pending.length) {
    const item = pending[cursor++];
    const slug = slugify(item.title);
    try {
      const html = await fetchText(`https://www.cgbookcase.com/textures/${slug}`);
      cached[slug] = parseDetailPage(html, slug);
    } catch (error) {
      failed++;
      console.warn(`跳过 ${slug}: ${error.message}`);
    }
    if (cursor % 100 === 0) console.log(`进度 ${cursor}/${pending.length}`);
  }
}
await Promise.all(Array.from({ length: 8 }, worker));

// 3) 合成 origins：slug → { u, mr, render, meta }
const origins = { materials: [] };
for (const item of eligible) {
  const slug = slugify(item.title);
  const page = cached[slug];
  if (!page) continue;
  const primary = page.thanks[0];
  // zip 命名形如 {baseName}{变体}_{分辨率}K.zip，变体可为空或 _MR；
  // 接入不限分辨率，统一取站方最高档，实际可用名由 verify-cgbookcase-zips.mjs 探测。
  const zipSuffix = primary
    ? primary.zipFile.replace(new RegExp(`_${primary.resolution}K\\.zip$`, 'i'), '').slice(primary.baseName.length)
    : '';
  origins.materials.push({
    slug,
    name: item.title,
    baseName: primary?.baseName ?? null,
    zipSuffix,
    maxResolution: item.resolution,
    render: page.render,
    files: item.files,
    tags: item.tags,
    categories: item.categories,
    colors: item.colors,
    oneType: item.oneType,
    ...(previousBySlug.get(slug)?.zipName && {
      zipName: previousBySlug.get(slug).zipName,
    }),
  });
}
for (const entry of previous.materials)
  if (!origins.materials.some(material => material.slug === entry.slug))
    origins.materials.push(entry);
origins.materials.sort((a, b) => a.slug.localeCompare(b.slug));
await mkdir(CACHE_FOLDER, { recursive: true });
await writeFile(CACHE_PATH, `${JSON.stringify(cached)}\n`);
await writeFile(ORIGINS_PATH, `${JSON.stringify(origins, null, 2)}\n`);
console.log(`完成: ${origins.materials.length} 条写入 cgbookcase-origins.json，失败 ${failed}`);
