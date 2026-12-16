import type { AiTextureMethod, AiTextureResolution } from './ai-texture-types';

export const aiTextureResolutionCreditCosts = {
  1024: { description: 5, image: 5, photo: 10 },
  2048: { description: 15, image: 15, photo: 20 },
} satisfies Record<AiTextureResolution, Record<AiTextureMethod, number>>;

export const aiTextureCreditCosts = aiTextureResolutionCreditCosts[2048];

export function aiTextureCredits(
  method: AiTextureMethod,
  resolution: AiTextureResolution = 2048
) {
  return aiTextureResolutionCreditCosts[resolution][method];
}
