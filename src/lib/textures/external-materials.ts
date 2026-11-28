export interface ExternalMaterial {
  id: `external:${string}`;
  asset: `external-${string}`;
  name: string;
  displayName?: string;
  category?: import('./material-categories').MaterialCategory;
  sourceManifest?: import('./texture-source-manifest').TextureSourceManifest;
  family: string;
  color: string;
  roughness: number;
  metallic: boolean;
  keywords: string;
}

const externalMaterials = new Map<string, ExternalMaterial>();

export function registerExternalMaterial(preset: ExternalMaterial) {
  const assetId = preset.id.slice('external:'.length);
  if (
    !/^[A-Za-z][A-Za-z0-9_]{0,99}$/.test(assetId) ||
    preset.asset !== `external-${assetId}` ||
    !preset.name ||
    !/^#[0-9a-f]{6}$/i.test(preset.color) ||
    !Number.isFinite(preset.roughness) ||
    preset.roughness < 0 ||
    preset.roughness > 1
  )
    throw new Error(`Invalid external material information: ${preset.id}.`);
  externalMaterials.set(preset.id, preset);
}

export function getExternalMaterial(id: string) {
  return externalMaterials.get(id);
}
