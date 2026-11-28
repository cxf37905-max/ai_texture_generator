import { textureAssetRoot } from './texture-asset-path';
import type { TextureSourceManifest } from './texture-source-manifest';

export function isDefaultMaterialSource(asset: string, size: number) {
  return asset === 'WoodFloor051' && size === 2048;
}

export function defaultMaterialManifest(
  origin: string,
  preview: boolean
): TextureSourceManifest {
  const filenames = [
    'WoodFloor051_2K-PNG_AmbientOcclusion.png',
    'WoodFloor051_2K-PNG_Color.png',
    'WoodFloor051_2K-PNG_Displacement.png',
    ...(!preview ? ['WoodFloor051_2K-PNG_NormalDX.png'] : []),
    'WoodFloor051_2K-PNG_NormalGL.png',
    'WoodFloor051_2K-PNG_Roughness.png',
    ...(!preview ? ['WoodFloor051.png'] : []),
  ];
  const root = new URL('default-oak/4f6b8aeb/', textureAssetRoot(origin));
  return {
    kind: 'images',
    channels: {},
    files: filenames.map((name) => ({ name, url: new URL(name, root).href })),
  };
}
