import { expect, it } from 'vitest';
import { publicTextureAssetKey } from '@/lib/textures/public-texture-assets';
import manifest from '@/lib/textures/catalog/prepared-models.json';

it('只开放固定的展示模型和默认材质，用户材质及任意桶文件不能从公共入口读取', () => {
  expect(publicTextureAssetKey(manifest['storage-chest'].current.file)).toMatch(
    /^materials\/prepared/
  );
  expect(publicTextureAssetKey('showcase/v1-storage-chest.glb')).toBeTruthy();
  for (const path of [
    'generations/123/color.png',
    '../generations/123/color.png',
    'default-oak/../../secret',
    'showcase/secret.glb',
    'receipt.json',
  ])
    expect(publicTextureAssetKey(path)).toBeNull();
});
