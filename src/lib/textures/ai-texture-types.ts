import { z } from 'zod';
import type { AiPreviewSettings } from './ai-preview-settings';

export const aiTextureMethodSchema = z.enum(['description', 'image', 'photo']);
export type AiTextureMethod = z.infer<typeof aiTextureMethodSchema>;
export const aiTextureResolutionSchema = z.union([
  z.literal(1024),
  z.literal(2048),
]);
export type AiTextureResolution = z.infer<typeof aiTextureResolutionSchema>;
export const aiTextureChannels = [
  'color',
  'normal',
  'roughness',
  'height',
  'metalness',
] as const;
export type AiTextureMaps = Record<(typeof aiTextureChannels)[number], string> &
  Record<string, string>;

export function isAiTextureFileKey(key: string) {
  return (
    aiTextureChannels.some((channel) => channel === key) ||
    /^extra_[1-9]\d*$/.test(key)
  );
}

export interface AiTextureJob {
  id: string;
  status: 'submitting' | 'queued' | 'saving' | 'completed' | 'failed';
  method: AiTextureMethod;
  resolution?: AiTextureResolution;
  credits: number;
  category: string;
  error?: string | null;
  prompt?: string;
  createdAt?: string;
  mapKeys?: string[];
  previewSettings?: AiPreviewSettings | null;
}

export function isAiTexturePending(job?: AiTextureJob | null) {
  return Boolean(
    job && ['submitting', 'queued', 'saving'].includes(job.status)
  );
}
