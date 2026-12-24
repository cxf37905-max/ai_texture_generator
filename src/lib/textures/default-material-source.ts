import { textureAssetRoot } from './texture-asset-path';
import type { TextureSourceManifest } from './texture-source-manifest';

export function isDefaultMaterialSource(
  asset: string,
  size: number,
  preview = false
) {
  return (
    asset === 'WoodFloor051' && (size === 2048 || (preview && size === 1024))
  );
}

export function defaultMaterialFiles(preview: boolean) {
  return [
    'WoodFloor051_2K-PNG_AmbientOcclusion.png',
    'WoodFloor051_2K-PNG_Color.png',
    'WoodFloor051_2K-PNG_Displacement.png',
    ...(!preview ? ['WoodFloor051_2K-PNG_NormalDX.png'] : []),
    'WoodFloor051_2K-PNG_NormalGL.png',
    'WoodFloor051_2K-PNG_Roughness.png',
    ...(!preview ? ['WoodFloor051.png'] : []),
  ].map((name) => ({ name, path: `default-oak/4f6b8aeb/${name}` }));
}

export function defaultMaterialManifest(
  origin: string,
  preview: boolean,
  size = 2048
): TextureSourceManifest {
  const root = textureAssetRoot(origin);
  return {
    kind: 'images',
    channels: {},
    files: defaultMaterialFiles(preview).map(({ name, path }) => {
      // 作者提供的 1K 原图只用于首帧，导出始终读取完整的 2K 文件。
      if (preview && size === 1024) {
        const file = name.replace('_2K-', '_1K-');
        return {
          name: file,
          url: new URL(`/textures/oak-bf974d78/${file}`, origin).href,
        };
      }
      return { name, url: new URL(path, root).href };
    }),
  };
}
