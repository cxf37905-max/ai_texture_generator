import { AwsClient } from 'aws4fetch';
import models from '@/lib/textures/catalog/prepared-models.json';
import { defaultMaterialFiles } from '@/lib/textures/default-material-source';
import { publicTextureAssetKey } from '@/lib/textures/public-texture-assets';
import { textureR2Config } from '@/lib/textures/texture-r2-storage';

// 仅为首页固定的公开文件生成只读链接，不接受客户端指定的存储路径。
function previewFiles() {
  const paths = [
    ...defaultMaterialFiles(true).map(({ path }) => path),
    models['storage-chest'].current.file,
    'showcase/v1-storage-chest.glb',
  ];
  const files = paths.map((path) => {
    const key = publicTextureAssetKey(path);
    if (!key) throw new Error('Unexpected preview asset.');
    // 只有已验证过的版本才有 Brotli 副本。模型更新后自动使用原文件。
    const compressed =
      path === 'prepared/v2/storage-chest-current-96f2c6281cea61d1.bin';
    return {
      path: `/api/texture-assets/${path}`,
      key: compressed ? `${key}.br` : key,
    };
  });
  files.push({
    path: '/environments/studio-4k.hdr',
    key: 'materials/environments/studio-4k-0e668c7a13101343.hdr.br',
  });
  for (const { name } of defaultMaterialFiles(true)) {
    const file = name.replace('_2K-', '_1K-');
    files.push({
      path: `/textures/oak-bf974d78/${file}`,
      key: `materials/default-oak/bf974d78/${file}`,
    });
  }
  return files;
}

export async function GET() {
  const { endpoint, ...credentials } = textureR2Config();
  const client = new AwsClient({ ...credentials, service: 's3' });
  // 同一天的链接保持一致，刷新和新标签页可复用浏览器缓存。
  const datetime =
    new Date().toISOString().slice(0, 10).replaceAll('-', '') + 'T000000Z';
  const links = await Promise.all(
    previewFiles().map(async ({ path, key }) => {
      const request = await client.sign(
        `${endpoint}/${key}?X-Amz-Expires=172800`,
        {
          method: 'GET',
          aws: { signQuery: true, datetime },
        }
      );
      return [path, request.url];
    })
  );
  return Response.json(Object.fromEntries(links), {
    headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=3600' },
  });
}
