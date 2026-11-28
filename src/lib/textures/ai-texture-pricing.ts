import type { AiTextureMethod } from './ai-texture-types';

export const aiTextureCreditCosts = {
  description: 10,
  image: 10,
  photo: 20,
} as const satisfies Record<AiTextureMethod, number>;
