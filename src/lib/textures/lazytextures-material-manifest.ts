import origins from './catalog/lazytextures-origins.json';
import type { SourceMaterialFile } from './source-material-maps';
import { sourceFileManifest } from './source-file-manifest';

interface LazyMaterial {
  name: string;
  category: string;
  thumbnail: string;
  files: SourceMaterialFile[];
}

const materials = new Map(
  (origins.materials as LazyMaterial[]).map((material) => [
    `lt_${material.name.replaceAll(/[^A-Za-z0-9_]/g, '_')}`,
    material,
  ])
);

export function lazyTexturesMaterial(asset: string) {
  const material = materials.get(asset.replace(/^external-/, ''));
  if (!material) throw new Error(`Unknown LazyTextures material: ${asset}.`);
  return material;
}

export function lazyTexturesManifest(asset: string) {
  return sourceFileManifest(asset, lazyTexturesMaterial(asset).files);
}
