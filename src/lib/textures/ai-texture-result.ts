import { z } from 'zod';
import { aiTextureChannels, type AiTextureMaps } from './ai-texture-types';

export function isFalImageUrl(value: string) {
  const url = new URL(value);
  return (
    url.protocol === 'https:' &&
    !url.username &&
    !url.password &&
    !url.port &&
    (url.hostname === 'fal.media' || url.hostname.endsWith('.fal.media'))
  );
}

const resultSchema = z.object({
  images: z.array(
    z.object({
      url: z.url().refine(isFalImageUrl),
      map_type: z.string().optional(),
    })
  ),
});

export function parseAiTextureMaps(value: unknown): AiTextureMaps {
  const result = resultSchema.parse(value);
  const maps: Record<string, string> = {};
  let extraCount = 0;
  for (const image of result.images) {
    const channel = image.map_type === 'basecolor' ? 'color' : image.map_type;
    if (
      channel &&
      aiTextureChannels.some((known) => known === channel) &&
      !maps[channel]
    )
      maps[channel] = image.url;
    else maps[`extra_${++extraCount}`] = image.url;
  }
  for (const channel of aiTextureChannels)
    if (!maps[channel]) throw new Error(`生成结果缺少贴图：${channel}`);
  return maps as AiTextureMaps;
}
