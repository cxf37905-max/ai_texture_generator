// 核对公开原图的图片头，只读取少量字节，不下载整套素材。
import { readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';

function imageHeader(bytes, url) {
  if (bytes.length >= 24 && bytes.readUInt32BE(0) === 0x89504e47)
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), format: 'png' };
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    for (let offset = 2; offset + 8 < bytes.length;) {
      if (bytes[offset] !== 0xff) break;
      const marker = bytes[offset + 1];
      if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker))
        return { width: bytes.readUInt16BE(offset + 7), height: bytes.readUInt16BE(offset + 5), format: 'jpeg' };
      if (marker === 0xff) offset++;
      else offset += 2 + bytes.readUInt16BE(offset + 2);
    }
  }
  throw new Error(`LazyTextures 原图缺少可读取的 PNG/JPEG 图片头：${url}`);
}

const manifestPath = resolve('src/lib/textures/catalog/lazytextures-origins.json');
const origins = JSON.parse(await readFile(manifestPath, 'utf8'));
const cachePath = resolve(tmpdir(), 'codex-lazytextures-catalog-cache', 'verified-files.json');
let verified = {};
try { verified = JSON.parse(await readFile(cachePath, 'utf8')); }
catch (error) { if (error.code !== 'ENOENT') throw error; }
const urls = [...new Set(origins.materials.flatMap(material => material.files.map(file => file.url)))];
const pending = urls.filter(url => !verified[url]);
let next = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (next < pending.length) {
    const url = pending[next++];
    const response = await fetch(url, {
      headers: { Range: 'bytes=0-16383' }, signal: AbortSignal.timeout(45000),
    });
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`LazyTextures 原图不可用：${url}，状态 ${response.status}`);
    }
    const reader = response.body.getReader();
    const chunks = [];
    let size = 0;
    while (size < 16384) {
      const part = await reader.read();
      if (part.done) break;
      chunks.push(Buffer.from(part.value));
      size += part.value.length;
    }
    await reader.cancel();
    const metadata = imageHeader(Buffer.concat(chunks), url);
    if (!metadata.width || !metadata.height || !['png', 'jpeg', 'webp'].includes(metadata.format))
      throw new Error(`LazyTextures 原图格式不正确：${url}`);
    verified[url] = { width: metadata.width, height: metadata.height, format: metadata.format };
    if (next % 100 === 0) {
      await writeFile(cachePath, JSON.stringify(verified));
      console.log(`原图检查 ${next}/${pending.length}`);
    }
  }
}));
await writeFile(cachePath, JSON.stringify(verified));
console.log(JSON.stringify({ materials: origins.materials.length, verifiedFiles: urls.length }));
