import 'server-only';
import { aiTextureCreditCosts, aiTextureCredits } from './ai-texture-pricing';
import type { AiTextureMethod, AiTextureResolution } from './ai-texture-types';

export const aiTextureEndpoints = {
  description: 'fal-ai/patina/material',
  image: 'fal-ai/patina/material',
  photo: 'fal-ai/patina/material/extract',
} as const;

export function aiTextureCost(
  method: AiTextureMethod,
  resolution: AiTextureResolution = 2048
) {
  return aiTextureCredits(method, resolution);
}

export function aiTexturePrices() {
  return { ...aiTextureCreditCosts };
}

export function requireFalKey() {
  const key = process.env.FAL_KEY;
  if (!key) throw new Error('尚未配置材质生成服务的 FAL_KEY');
  return key;
}
