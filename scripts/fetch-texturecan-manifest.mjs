// 读取公开目录及压缩包目录，只保存原站链接和文件名，不保存材质图片。
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import sourceMaterialMaps from '../src/lib/textures/source-material-maps.ts';

const { identifyMaterialMap } = sourceMaterialMaps;

const website = 'https://www.texturecan.com';
const cacheRoot = resolve(tmpdir(), 'codex-texturecan-catalog-cache');
await mkdir(cacheRoot, { recursive: true });
const headers = { 'User-Agent': 'AiTextureGenerator/1.0 (CC0 material browser)' };

async function cachedText(filename, url) {
  const path = resolve(cacheRoot, filename);
  try {
    return await readFile(path, 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(45000) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`${url} 返回 ${response.status}`);
  const text = await response.text();
  await writeFile(path, text);
  return text;
}

function decodeText(text) {
  return text.replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"').replace(/<[^>]+>/g, '').trim();
}

async function archiveFiles(url) {
  const path = resolve(cacheRoot, `${url.split('/').at(-1)}.json`);
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  const response = await fetch(url, {
    headers: { ...headers, Range: 'bytes=-65557' },
    signal: AbortSignal.timeout(45000),
  });
  if (response.status === 404) return null;
  if (response.status !== 206) {
    await response.body?.cancel();
    throw new Error(`无法读取压缩包目录：${url}，状态 ${response.status}`);
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  const footer = bytes.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (footer < 0 || footer + 22 > bytes.length)
    throw new Error(`压缩包缺少目录结尾：${url}`);
  const count = bytes.readUInt16LE(footer + 10);
  const files = [];
  for (let offset = 0; offset <= bytes.length - 46; offset++) {
    if (bytes.readUInt32LE(offset) !== 0x02014b50) continue;
    const length = bytes.readUInt16LE(offset + 28);
    files.push(bytes.subarray(offset + 46, offset + 46 + length).toString('utf8'));
    offset += 45 + length + bytes.readUInt16LE(offset + 30) + bytes.readUInt16LE(offset + 32);
  }
  if (!files.length || files.length !== count)
    throw new Error(`压缩包目录不完整：${url}，读取 ${files.length}/${count}`);
  await writeFile(path, JSON.stringify(files));
  return files;
}

const homeResponse = await fetch(`${website}/category/New/`, {
  headers, signal: AbortSignal.timeout(45000),
});
if (!homeResponse.ok) throw new Error(`TextureCan 目录返回 ${homeResponse.status}`);
const home = await homeResponse.text();
const ids = [...home.matchAll(/\/details\/(\d+)\//g)].map(match => Number(match[1]));
if (!ids.length) throw new Error('TextureCan 目录没有材质编号');
const lastId = Math.max(...ids);
const materials = [];
const skipped = [];
let nextId = 1;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (nextId <= lastId) {
    const pageId = nextId++;
    const html = await cachedText(`${pageId}.html`, `${website}/details/${pageId}/`);
    if (!html) { skipped.push({ pageId, reason: '详情页不存在' }); continue; }
    const name = decodeText(/<title>(.*?)\|/s.exec(html)?.[1] ?? '');
    const archives = [...html.matchAll(/href="(\/downloads\/([^/]+)\/[^"?]+_(\d+)k_[^"?]+\.zip)"/g)]
      .map(match => ({ url: website + match[1], slug: match[2], resolution: Number(match[3]) }));
    const archive = archives.find(entry => entry.resolution === 2)
      ?? archives.find(entry => entry.resolution === 1)
      ?? archives.sort((a, b) => a.resolution - b.resolution)[0];
    if (!name || !archive) { skipped.push({ pageId, reason: '没有材质图片包' }); continue; }
    const files = await archiveFiles(archive.url);
    if (!files) { skipped.push({ pageId, reason: '图片包不存在' }); continue; }
    const imageFiles = files.filter(file => !file.startsWith('__MACOSX/') && /\.(png|jpe?g|webp)$/i.test(file));
    const channels = new Set(imageFiles.map(file => identifyMaterialMap(file).channel));
    if (!['color', 'normal', 'height', 'roughness'].every(channel => channels.has(channel))) {
      skipped.push({ pageId, reason: '缺少完整的颜色、法线、高度或粗糙度贴图' }); continue;
    }
    const keywords = /<meta name="keywords" content="([^"]*)"/.exec(html)?.[1] ?? '';
    const tags = decodeText(keywords).split(',').map(tag => tag.trim()).filter(Boolean).slice(12);
    const origin = { pageId, slug: archive.slug, name, tags, url: archive.url,
      thumbnail: `${website}/img/textures/${archive.slug}/${archive.slug}_plane_600.png`, files };
    const basenames = imageFiles.map(file => file.split('/').at(-1));
    if (new Set(basenames).size !== basenames.length) {
      // 少量图片包按 face/edge 或 body/spines/combined 分成多套，分别收录，防止同名文件互相覆盖。
      const prefixes = [...new Set(imageFiles.map(file => file.slice(0, file.lastIndexOf('/') + 1)))];
      const primary = prefixes.find(prefix => /\/combined\/$/.test(prefix)) ?? prefixes[0];
      for (const prefix of prefixes) {
        const selected = imageFiles.filter(file => file.startsWith(prefix));
        const roles = new Set(selected.map(file => identifyMaterialMap(file).channel));
        if (!['color', 'normal', 'height', 'roughness'].every(role => roles.has(role))) continue;
        const label = prefix.split('/').filter(Boolean).at(-1);
        materials.push({ ...origin, pathPrefix: prefix, files: selected,
          slug: prefix === primary ? archive.slug : `${archive.slug}_${label}`,
          name: prefix === primary ? name : `${name} (${label})` });
      }
    } else materials.push(origin);
    if (pageId % 50 === 0) console.log(`TextureCan 已检查 ${pageId}/${lastId}，可用 ${materials.length}`);
  }
}));
materials.sort((a, b) => a.pageId - b.pageId);
await writeFile(resolve('src/lib/textures/catalog/texturecan-origins.json'), JSON.stringify({ materials }));
await writeFile(resolve(cacheRoot, 'skipped.json'), JSON.stringify(skipped, null, 2));
console.log(JSON.stringify({ provider: 'TextureCan', checked: lastId, usable: materials.length, skipped: skipped.length }));
