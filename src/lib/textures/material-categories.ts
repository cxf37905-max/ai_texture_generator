import type { ModelShape } from './material-presets';

export const materialCategories = [
  { id: 'metal', label: 'Metal', shape: 'industrial' },
  { id: 'fabric', label: 'Fabric', shape: 'clothing' },
  { id: 'wood', label: 'Wood', shape: 'table' },
  { id: 'leather', label: 'Leather', shape: 'furniture' },
  { id: 'building', label: 'Building Textures', shape: 'wall' },
  { id: 'stone', label: 'Stone & Rock', shape: 'cube' },
  { id: 'terrain', label: 'Terrain', shape: 'cube' },
  { id: 'plastic', label: 'Plastic & Rubber', shape: 'tire' },
  { id: 'paper', label: 'Paper & Cardboard', shape: 'packaging' },
  { id: 'glass', label: 'Glass', shape: 'props' },
  { id: 'organic', label: 'Organic Surfaces', shape: 'creature' },
  { id: 'other', label: 'Other Textures', shape: 'sphere' },
] as const satisfies readonly {
  id: string;
  label: string;
  shape: ModelShape;
}[];

export type MaterialCategory = (typeof materialCategories)[number]['id'];
