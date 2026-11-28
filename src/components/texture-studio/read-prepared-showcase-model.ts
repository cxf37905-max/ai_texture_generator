import manifest from '@/lib/textures/catalog/prepared-models.json';
import { decodePreparedShowcaseModel } from './prepared-showcase-model';

export async function readPreparedShowcaseModel(
  root: string,
  asset: string,
  subdivide: boolean
) {
  const record = (
    manifest as Record<
      string,
      { current: { file: string }; original: { file: string } }
    >
  )[asset];
  if (!record) throw new Error(`缺少预计算模型：${asset}`);
  const url = new URL(record[subdivide ? 'current' : 'original'].file, root)
    .href;
  const response = await fetch(url);
  if (!response.ok)
    throw new Error(`预计算模型读取失败（HTTP ${response.status}）：${url}`);
  return decodePreparedShowcaseModel(await response.arrayBuffer());
}
