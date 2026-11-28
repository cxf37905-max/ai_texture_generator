import { z } from 'zod';
import {
  maxMaterialRelief,
  maxSurfaceDetailStrength,
} from './material-presets';

export const aiPreviewModels = [
  { id: 'table', label: 'Box' },
  { id: 'sphere', label: 'Sphere' },
  { id: 'wall', label: 'Pedestal' },
  { id: 'cube', label: 'Rock' },
  { id: 'clothing', label: 'Jacket' },
  { id: 'furniture', label: 'Chair' },
  { id: 'industrial', label: 'Wheel rim' },
  { id: 'tire', label: 'Tire' },
  { id: 'props', label: 'Vase' },
  { id: 'packaging', label: 'Carton' },
  { id: 'creature', label: 'Bull head' },
] as const;

export const aiPreviewModelSchema = z.enum(aiPreviewModels.map(({ id }) => id));
export type AiPreviewModel = z.infer<typeof aiPreviewModelSchema>;

export const aiPreviewSettingsSchema = z.object({
  model: aiPreviewModelSchema,
  tint: z.string().regex(/^#[0-9a-f]{6}$/i),
  tintStrength: z.number().min(-1).max(1),
  brightness: z.number().min(-1).max(1).optional(),
  saturation: z.number().min(0).max(2).optional(),
  detailStrength: z.number().min(0).max(maxSurfaceDetailStrength).optional(),
  rotation: z
    .union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)])
    .optional(),
  repeats: z
    .number()
    .min(1 / 6)
    .max(6),
  roughness: z.number().min(0).max(1),
  roughnessAdjustment: z.number().min(-1).max(1).optional(),
  relief: z.number().min(0).max(maxMaterialRelief),
  seed: z.number().int().min(0).max(2147483647),
});
export type AiPreviewSettings = z.infer<typeof aiPreviewSettingsSchema>;
