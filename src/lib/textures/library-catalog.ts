import 'server-only';
import records from './catalog/materials.json';
import type { LibraryMaterial } from './library-material';
import { availableMaterialPresets } from './material-presets';
import { materialOriginRecords } from './material-origin-records';
import voxelOrigins from './catalog/voxel-origins.json';
import { materialCategoryFor } from './material-category';
import visualNames from './catalog/visual-names.json';

const knownAssets = new Set(
  availableMaterialPresets.map((preset) => preset.asset?.split('/')[0])
);
const knownColors = new Set(
  availableMaterialPresets.map((preset) =>
    preset.asset ? materialOriginRecords[preset.asset]?.color : undefined
  )
);
const sourceMaterials = (records as LibraryMaterial[]).filter((material) => {
  const id = material.asset.slice('external-'.length);
  const voxel = id.startsWith('vx_')
    ? (voxelOrigins as Record<string, { color: string }>)[id.slice(3)]
    : null;
  return !knownAssets.has(id) && (!voxel || !knownColors.has(voxel.color));
});

export const libraryMaterials = sourceMaterials.map((material) => ({
  ...material,
  displayName: (visualNames as Record<string, string>)[material.id],
  category: materialCategoryFor(material.name, material.family, material.keywords),
}));
