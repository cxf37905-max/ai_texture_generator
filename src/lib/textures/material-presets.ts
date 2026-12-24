import { curatedMaterialSamples } from './curated-materials';
import { defaultRelief } from './default-relief';
import { expandedStockMaterialSamples } from './expanded-stock-materials';
import {
  getExternalMaterial,
  type ExternalMaterial,
} from './external-materials';
import { gameMaterialSamples } from './game-material-samples';
import { materialOriginRecords } from './material-origin-records';
import { proceduralMaterials } from './procedural-materials';
import { stockMaterialSamples } from './stock-material-samples';
import builtinVisualNames from './catalog/builtin-visual-names.json';

const starterMaterials = [
  {
    id: 'plaster',
    asset: 'Plaster001',
    name: 'Soft plaster',
    family: 'Plaster, Paint & Wallpaper',
    description: 'Quiet texture. Beautiful imperfections.',
    color: '#e4dacc',
    roughness: 0.78,
    metallic: false,
  },
  {
    id: 'wood',
    asset: 'WoodFloor051',
    name: 'Natural oak',
    family: 'Wood',
    description: 'Warm grain, naturally grounded.',
    color: '#b99470',
    roughness: 0.58,
    metallic: false,
  },
  {
    id: 'concrete',
    asset: 'Concrete034',
    name: 'Raw concrete',
    family: 'Concrete & Terrazzo',
    description: 'Honest surfaces with a little character.',
    color: '#b6b4ad',
    roughness: 0.82,
    metallic: false,
  },
  {
    id: 'tile',
    asset: 'Tiles074',
    name: 'Ceramic tile',
    family: 'Tile & Ceramic',
    description: 'Small details. A considered finish.',
    color: '#d5c9b7',
    roughness: 0.35,
    metallic: false,
  },
  {
    id: 'metal',
    asset: 'Metal032',
    name: 'Weathered metal',
    family: 'Metal',
    description: 'A surface that catches the light.',
    color: '#a6a49d',
    roughness: 0.45,
    metallic: true,
  },
  {
    id: 'fabric',
    asset: 'Fabric029',
    name: 'Woven fabric',
    family: 'Fabric & Woven',
    description: 'Tactile threads, down to the detail.',
    color: '#a3917f',
    roughness: 0.9,
    metallic: false,
  },
  {
    id: 'stone-wall',
    asset: null,
    name: 'Weathered stone wall',
    family: 'Stone & Rock',
    description: 'Uneven blocks with deep joints.',
    color: '#8c8273',
    roughness: 0.83,
    metallic: false,
  },
  {
    id: 'clear-glass',
    asset: null,
    name: 'Clear glass',
    family: 'Glass, Ice & Water',
    description: 'Transparent glass 透明玻璃',
    color: '#ecfaf7',
    roughness: 0.08,
    metallic: false,
    optics: { transmission: 0.96, ior: 1.46, thickness: 0.25 },
  },
  {
    id: 'frosted-glass',
    asset: null,
    name: 'Frosted glass',
    family: 'Glass, Ice & Water',
    description: 'Translucent etched glass 磨砂玻璃',
    color: '#e0f1ef',
    roughness: 0.44,
    metallic: false,
    optics: { transmission: 0.87, ior: 1.46, thickness: 0.25 },
  },
  {
    id: 'water-ripples',
    asset: null,
    name: 'Shallow water ripples',
    family: 'Glass, Ice & Water',
    description: 'Seamless still ripples 水面 水波',
    color: '#b0d3ce',
    roughness: 0.15,
    metallic: false,
    optics: { transmission: 0.88, ior: 1.33, thickness: 0.3 },
  },
  {
    id: 'carbon-fiber',
    asset: null,
    name: 'Woven carbon fiber',
    family: 'Plastic, Rubber & Composites',
    description: 'Composite diagonal weave 碳纤维',
    color: '#424546',
    roughness: 0.33,
    metallic: false,
  },
] as const;

const seamlessRevisions = new Set<string>([
  'FantasyCarvedWall',
  'FantasyWoodPlanks',
  'SciFiArmorPanel',
]);

const stockMaterials = [
  ...stockMaterialSamples,
  ...expandedStockMaterialSamples,
  ...curatedMaterialSamples,
  ...gameMaterialSamples,
].map(([asset, name, family, color, metallic, keywords]) => ({
  id: asset,
  asset: seamlessRevisions.has(asset)
    ? (`${asset}/seamless-v2` as const)
    : asset,
  name,
  family,
  color,
  metallic,
  keywords,
  assetExtension: 'webp' as const,
  roughness: 0.6,
}));

export const materialPresets = [
  ...starterMaterials,
  ...proceduralMaterials,
  ...stockMaterials,
].map((preset) => ({
  ...preset,
  displayName: (builtinVisualNames as Record<string, string>)[preset.id],
}));

export const availableMaterialPresets = materialPresets.filter((preset) => {
  if (
    !preset.asset ||
    preset.id.startsWith('Retro') ||
    preset.id === 'FantasyRunicStone'
  )
    return false;
  const source = materialOriginRecords[preset.asset.split('/')[0]];
  return (
    !source ||
    Boolean(source.roughness && (!preset.metallic || source.metalness))
  );
});

export type MaterialId =
  | (typeof materialPresets)[number]['id']
  | ExternalMaterial['id'];
export type ModelShape =
  | 'plane'
  | 'terrain-block'
  | 'sphere'
  | 'cube'
  | 'wall'
  | 'clothing'
  | 'armor'
  | 'creature'
  | 'furniture'
  | 'car-seat'
  | 'table'
  | 'props'
  | 'industrial'
  | 'tire'
  | 'packaging';
export const textureChannels = [
  'color',
  'normal',
  'roughness',
  'height',
  'metalness',
] as const;
export type TextureChannel = (typeof textureChannels)[number];

export const stoneWallDefaults = { moss: 0, wear: 0.55 };
export const maxMaterialRelief = 6;
export const maxSurfaceDetailStrength = 10;

export interface MaterialSettings {
  material: MaterialId;
  tint: string;
  tintStrength: number;
  brightness?: number;
  saturation?: number;
  detailStrength?: number;
  roughness: number;
  roughnessAdjustment?: number;
  relief: number;
  repeats: number;
  rotation: 0 | 90 | 180 | 270;
  seed: number;
  stoneWall?: typeof stoneWallDefaults;
}

export function getMaterialPreset(id: MaterialId) {
  const external = getExternalMaterial(id);
  if (external) return external;
  const preset = materialPresets.find((material) => material.id === id);
  if (!preset) throw new Error(`Unknown material: ${id}.`);
  return preset;
}

export function defaultMaterialSettings(
  material: MaterialId
): MaterialSettings {
  const preset = getMaterialPreset(material);
  return {
    material,
    tint: preset.color,
    tintStrength: 0,
    brightness: 0,
    saturation: 1,
    detailStrength: 1,
    roughness: preset.roughness,
    relief: defaultRelief(material, preset.family),
    repeats: 1,
    rotation: 0,
    seed: 0,
    ...(material === 'stone-wall' && { stoneWall: stoneWallDefaults }),
  };
}

export interface TexturePixels {
  color: Uint8ClampedArray;
  normal: Uint8ClampedArray;
  roughness: Uint8ClampedArray;
  height: Uint8ClampedArray;
  metalness: Uint8ClampedArray;
}

export type TextureSurfacePixels = TexturePixels & {
  occlusion?: Uint8ClampedArray;
  opacity?: Uint8ClampedArray;
  emission?: Uint8ClampedArray;
  specular?: Uint8ClampedArray;
  specularLevel?: Uint8ClampedArray;
  anisotropyRotation?: Uint8ClampedArray;
  anisotropyStrength?: Uint8ClampedArray;
  translucency?: Uint8ClampedArray;
  scattering?: Uint8ClampedArray;
  hardcodedMetal?: Uint8ClampedArray;
};

export interface TextureResult {
  size: number;
  height?: number;
  authorSettings?: import('./author-material-settings').AuthorMaterialSettings;
  renderSettings?: import('./material-render-settings').MaterialRenderSettings;
  original?: boolean;
  pixels: TextureSurfacePixels;
  previewHeight?: Float32Array;
  maps?: import('./source-material-maps').MaterialMapPreview[];
  originalFiles?: Record<string, Uint8Array>;
}

export interface TexturePreview {
  material: MaterialId;
  originalPreview: import('./material-worker-messages').OriginalPreviewMaps;
  size: number;
  thumbnailStrip?: Blob;
  maps: import('./source-material-maps').MaterialMapPreview[];
}

export type TextureExportTarget =
  | 'blender'
  | 'unity'
  | 'unity-urp'
  | 'unreal'
  | 'textures';
