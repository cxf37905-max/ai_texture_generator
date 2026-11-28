import { z } from 'zod';
import type { AiPreviewSettings } from './ai-preview-settings';

export const aiTextureMethodSchema = z.enum(['description', 'image', 'photo']);
export type AiTextureMethod = z.infer<typeof aiTextureMethodSchema>;
export const aiTextureChannels = [
  'color',
  'normal',
  'roughness',
  'height',
  'metalness',
] as const;
export type AiTextureMaps = Record<(typeof aiTextureChannels)[number], string>;

export interface AiTextureJob {
  id: string;
  status: 'submitting' | 'queued' | 'saving' | 'completed' | 'failed';
  method: AiTextureMethod;
  credits: number;
  category: string;
  error?: string | null;
  prompt?: string;
  createdAt?: string;
  previewSettings?: AiPreviewSettings | null;
}

export function isAiTexturePending(job?: AiTextureJob | null) {
  return Boolean(
    job && ['submitting', 'queued', 'saving'].includes(job.status)
  );
}
