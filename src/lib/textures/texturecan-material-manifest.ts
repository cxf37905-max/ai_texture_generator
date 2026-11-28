import origins from './catalog/texturecan-origins.json';

interface TextureCanMaterial {
  pageId: number;
  slug: string;
  name: string;
  url: string;
  thumbnail: string;
  files: string[];
  pathPrefix?: string;
}

const materials = new Map(
  (origins.materials as TextureCanMaterial[]).map((material) => [
    `tc_${material.slug}`,
    material,
  ])
);

export function textureCanMaterial(asset: string) {
  const material = materials.get(asset.replace(/^external-/, ''));
  if (!material) throw new Error(`Unknown TextureCan material: ${asset}.`);
  return material;
}

export function textureCanArchiveManifest(asset: string) {
  const material = textureCanMaterial(asset);
  return {
    kind: 'archive' as const,
    url: material.url,
    ...(material.pathPrefix && { pathPrefix: material.pathPrefix }),
  };
}
