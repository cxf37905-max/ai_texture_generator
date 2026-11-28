// 核验 sharetextures.com zip 直链实际可用性。详情页列出的 zip 链接偶有站方坏包，
// HEAD 探测清单里每款的最高可用档位写入 resolution；全部失效记 0（接入时跳过）。
// 结果直接回写 sharetextures-origins.json，可增量重跑（已核验的跳过）。
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const UA = 'AiTextureGenerator/1.0 (CC0 material browser; +local dev)';
const ORIGINS_PATH = resolve('src/lib/textures/catalog/sharetextures-origins.json');

const origins = JSON.parse(await readFile(ORIGINS_PATH, 'utf8'));
const pending = origins.materials.filter((material) => !material.resolution);
console.log(`待核验 ${pending.length}/${origins.materials.length} 条`);

async function zipExists(material, resolution) {
  const url = `https://files.sharetextures.com/file/${material.zipPath}-${resolution}K.zip`;
  try {
    const response = await fetch(url, {
      method: 'HEAD',
      headers: { 'User-Agent': UA },
      signal: AbortSignal.timeout(20000),
    });
    return response.ok;
  } catch {
    return false;
  }
}

let cursor = 0;
let verified = 0;
let failed = 0;
async function worker() {
  while (cursor < pending.length) {
    const material = pending[cursor++];
    // 详情页给的档位从高到低降档探测，第一个 200 即最高可用分辨率。
    for (const resolution of material.resolutions) {
      if (await zipExists(material, resolution)) {
        material.resolution = resolution;
        verified++;
        break;
      }
    }
    if (!material.resolution) failed++;
    if (cursor % 100 === 0) console.log(`进度 ${cursor}/${pending.length}，可用 ${verified}`);
  }
}
await Promise.all(Array.from({ length: 12 }, worker));

await writeFile(ORIGINS_PATH, `${JSON.stringify(origins, null, 2)}\n`);
console.log(`完成: 可用 ${verified}，无可用包 ${failed}，已写回 sharetextures-origins.json`);
