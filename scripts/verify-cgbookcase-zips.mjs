// 核验最高档原包及预览用的 1K、2K 原包，回写实际可用文件名。
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const UA = 'AiTextureGenerator/1.0 (CC0 material browser)';
const ORIGINS_PATH = resolve('src/lib/textures/catalog/cgbookcase-origins.json');
const zipVolume = 'https://cgbookcase-volume.b-cdn.net/t/';

const { materials } = JSON.parse(await readFile(ORIGINS_PATH, 'utf8'));
const pending = materials.filter(material => !material.zipName || !material.previewArchives);
console.log(`待核验 ${pending.length}/${materials.length} 条`);

let cursor = 0;
const stats = { max: 0, missing: [] };
async function probe(url, attempt = 0) {
  const res = await fetch(url, {
    method: 'GET',
    headers: { 'User-Agent': UA, Referer: 'https://www.cgbookcase.com/', Range: 'bytes=0-0' },
    signal: AbortSignal.timeout(30000),
  }).catch(() => null);
  if (!res) return attempt < 3 ? probe(url, attempt + 1) : false;
  // 限流/网关错误时退避重试，404 才是确定不存在
  if (res.status === 403 || res.status === 429 || res.status >= 500) {
    await res.body?.cancel();
    if (attempt < 3) {
      await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
      return probe(url, attempt + 1);
    }
    return false;
  }
  const ok = res.status === 206 || res.status === 200;
  await res.body?.cancel();
  return ok;
}
async function worker() {
  while (cursor < pending.length) {
    const m = pending[cursor++];
    // 不限制分辨率：从 API 标称的最高档逐级降档探测（站方部分分辨率漏传），
    // 取实际存在的最高档，一款全分辨率都缺失才算 missing。
    let hit = m.zipName ? { name: m.zipName, pick: 'max' } : null;
    for (let res = m.maxResolution; res >= 1 && !hit; res--) {
      const name = `${m.baseName}${m.zipSuffix}_${res}K.zip`;
      if (await probe(zipVolume + name)) hit = { name, pick: 'max' };
    }
    if (!hit) { delete m.zipName; stats.missing.push(m.slug); continue; }
    m.zipName = hit.name;
    m.previewArchives = {};
    for (const resolution of [1, 2]) {
      const name = `${m.baseName}${m.zipSuffix}_${resolution}K.zip`;
      if (await probe(zipVolume + name)) m.previewArchives[resolution] = name;
    }
    stats[hit.pick]++;
    if (cursor % 100 === 0) console.log(`进度 ${cursor}/${materials.length}`);
  }
}
// 并发 3：CDN 会对高频请求限流（403），并发太高结果不可靠
await Promise.all(Array.from({ length: 3 }, worker));
await writeFile(ORIGINS_PATH, `${JSON.stringify({ materials }, null, 2)}\n`);
console.log(JSON.stringify({ ...stats, missing: stats.missing.length, missingList: stats.missing.slice(0, 10) }));
