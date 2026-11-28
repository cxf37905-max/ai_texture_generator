import type { MaterialId } from './material-presets';
import { gameMaterialSamples } from './game-material-samples';

export const materialArtDirections = [
  { id: 'realistic', label: 'Realistic', featured: 'wood' },
  {
    id: 'fantasy',
    label: 'Stylized Fantasy',
    featured: 'FantasyDungeonWall',
  },
  {
    id: 'sci-fi',
    label: 'Sci-Fi',
    featured: 'SciFiBulkhead',
  },
  {
    id: 'stylized-pbr',
    label: 'Stylized PBR',
    featured: 'PaintedStoneFloor011',
  },
  {
    id: 'voxel',
    label: 'Voxel PBR',
    featured: 'VoxelChiseledSandstone',
  },
  {
    id: 'medieval',
    label: 'Stylized Medieval',
    featured: 'FantasyCastleStone',
  },
  {
    id: 'nature',
    label: 'Stylized Nature',
    featured: 'FantasyGrass',
  },
] as const satisfies readonly {
  id: string;
  label: string;
  featured: MaterialId;
}[];

export type MaterialArtDirection = (typeof materialArtDirections)[number]['id'];

const sciFiMaterials = new Set<MaterialId>([
  'SciFiArmorPanel',
  'SciFiBulkhead',
  'SciFiVent',
  'SciFiPatternPanel',
  'carbon-fiber',
  'speaker-mesh',
  'SolarPanel003',
  'SolarPanel004',
  'MetalWalkway014',
  'DiamondPlate009',
  'CorrugatedSteel009',
]);

const stylizedMaterials = new Set<MaterialId>(
  gameMaterialSamples
    .filter(([id]) => !id.startsWith('Retro') && !id.startsWith('Voxel'))
    .map(([id]) => id)
);

export function artDirectionForMaterial(
  material: MaterialId
): MaterialArtDirection {
  // gendosplace 全量库条目（catalog direction 已在生成时写入，这里兜底
  // 处理已注册为 preset 的 gl_ 材质）。
  if (material.startsWith('gl_Stylized_')) return 'stylized-pbr';
  if (/^gl_(Sci|Greeble|Circuit|Solar)/.test(material)) return 'sci-fi';
  if (material.startsWith('Fantasy')) return 'fantasy';
  if (stylizedMaterials.has(material)) return 'stylized-pbr';
  if (material.startsWith('Voxel')) return 'voxel';
  return sciFiMaterials.has(material) ? 'sci-fi' : 'realistic';
}

export function materialBelongsToDirection(
  material: MaterialId,
  direction: MaterialArtDirection
) {
  if (direction === 'medieval')
    return /^(Fantasy(?:Castle|Dungeon|Carved|Wood|Timber|Roof|Thatch|Leather|Metal|Crate|Cobble|Terracotta)|Painted(?:Bricks|Wood|Stone|Roof))/.test(
      material
    );
  if (direction === 'nature')
    return /^(Fantasy(?:Grass|Cliff|Crystal|Water|Ice|Sand|Bark|Leaves|Lava|Mud)|Painted(?:Grass|Ground|Cliff|Rocks|Leaves|Bark|Sand|Layered))/.test(
      material
    );
  return artDirectionForMaterial(material) === direction;
}
