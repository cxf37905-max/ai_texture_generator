import type { MaterialSettings } from './material-presets';

export function materialImageSampling(
  width: number,
  height: number,
  { repeats, rotation, seed }: MaterialSettings,
  outputWidth = width,
  outputHeight = height
) {
  const rotated = rotation === 90 || rotation === 270;
  const offset = (length: number, shift: number) =>
    Math.floor((Math.max(0, 1 - repeats) * length) / 2) +
    Math.floor(((shift % 1024) * length) / 1024);
  const offsetX = offset(width, seed * (rotated ? 137 : 73));
  const offsetY = offset(height, seed * (rotated ? 73 : 137));
  const sample = (x: number, output: number, length: number, start: number) =>
    Math.floor((Math.floor((x * length) / output) * repeats + start) % length);
  return {
    width: rotated ? outputHeight : outputWidth,
    height: rotated ? outputWidth : outputHeight,
    index: (x: number, y: number) => {
      const u = rotated
        ? sample(y, outputWidth, width, offsetX)
        : sample(x, outputWidth, width, offsetX);
      const v = rotated
        ? sample(x, outputHeight, height, offsetY)
        : sample(y, outputHeight, height, offsetY);
      if (rotation === 90) return (height - 1 - v) * width + u;
      if (rotation === 180) return (height - 1 - v) * width + width - 1 - u;
      if (rotation === 270) return v * width + width - 1 - u;
      return v * width + u;
    },
  };
}
