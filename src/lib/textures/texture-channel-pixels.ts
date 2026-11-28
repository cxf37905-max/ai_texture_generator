import type { TextureSurfacePixels } from './material-presets';
import type { SourceMaterial, TextureDimensions } from './source-material-maps';

export function sourceChannelDimensions(
  source: SourceMaterial,
  channel: keyof TextureSurfacePixels
): TextureDimensions {
  return (
    source.channelDimensions?.[channel] ?? {
      width: source.size,
      height: source.height ?? source.size,
    }
  );
}

export function sampleChannelAtSize(
  pixels: Uint8ClampedArray,
  source: TextureDimensions,
  target: TextureDimensions
) {
  if (source.width === target.width && source.height === target.height)
    return pixels;
  const sampled = new Uint8ClampedArray(target.width * target.height * 4);
  for (let y = 0; y < target.height; y++) {
    const row =
      Math.floor(((y + 0.5) * source.height) / target.height) * source.width;
    for (let x = 0; x < target.width; x++) {
      const from =
        (row + Math.floor(((x + 0.5) * source.width) / target.width)) * 4;
      const to = (y * target.width + x) * 4;
      for (let c = 0; c < 4; c++) sampled[to + c] = pixels[from + c];
    }
  }
  return sampled;
}

// GLB、Unity 等格式的合并辅助图需要统一像素网格，原始贴图文件仍独立保留。
export function nativeMaterialPixels(
  source: SourceMaterial,
  pixels: SourceMaterial['pixels']
): TextureSurfacePixels {
  const target = sourceChannelDimensions(source, 'color');
  const aligned = { ...pixels };
  for (const channel of Object.keys(pixels) as (keyof TextureSurfacePixels)[]) {
    const values = pixels[channel];
    if (values)
      aligned[channel] = sampleChannelAtSize(
        values,
        sourceChannelDimensions(source, channel),
        target
      );
  }
  const neutral = (r: number, g = r, b = r) => {
    const values = new Uint8ClampedArray(target.width * target.height * 4);
    for (let i = 0; i < values.length; i += 4) {
      values[i] = r;
      values[i + 1] = g;
      values[i + 2] = b;
      values[i + 3] = 255;
    }
    return values;
  };
  return {
    ...aligned,
    normal: aligned.normal ?? neutral(128, 128, 255),
    roughness: aligned.roughness ?? neutral(255),
    height: aligned.height ?? neutral(128),
    metalness: aligned.metalness ?? neutral(0),
  };
}
