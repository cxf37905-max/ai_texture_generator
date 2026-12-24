import manifest from '@/lib/textures/catalog/prepared-models.json';
import { downloadPreviewAsset } from '@/lib/textures/preview-download';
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
  const buffer = await downloadPreviewAsset(url, async (address) => {
    const response = await fetch(address);
    if (!response.ok)
      throw new Error(`预计算模型读取失败（HTTP ${response.status}）：${url}`);
    return response.arrayBuffer();
  });
  return decodePreparedShowcaseModel(buffer);
}
