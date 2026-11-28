import type { ModelShape } from '@/lib/textures/material-presets';

export interface ShowcaseModelDefinition {
  asset: string;
  slots?: readonly string[];
  part?: string;
  yaw?: number;
  segments?: number;
}

export const showcaseModels: Record<
  Exclude<ModelShape, 'plane' | 'sphere'>,
  ShowcaseModelDefinition
> = {
  cube: { asset: 'namaqualand-boulder-03' },
  'terrain-block': { asset: 'namaqualand-boulder-03' },
  wall: { asset: 'versailles-pedestal', yaw: 0.28 },
  table: { asset: 'storage-chest', slots: ['StorageSurface'], yaw: 0.27 },
  furniture: { asset: 'chair', yaw: -0.4 },
  clothing: { asset: 'jacket', yaw: -0.25 },
  armor: { asset: 'breastplate', yaw: -0.24 },
  creature: { asset: 'bull-head', yaw: -0.18 },
  props: { asset: 'ceramic-vase', yaw: -0.25 },
  industrial: { asset: 'rim', yaw: -0.3 },
  tire: { asset: 'tyre', yaw: -0.3 },
  packaging: { asset: 'carton', yaw: -0.35 },
  'car-seat': { asset: 'chair', yaw: -0.4 },
};
