export function anisotropyPixels(
  strength: Uint8ClampedArray,
  rotation?: Uint8ClampedArray
) {
  if (rotation && rotation.length !== strength.length)
    throw new Error(
      'Anisotropy direction and strength maps have different dimensions.'
    );
  const output = new Uint8ClampedArray(strength.length);
  for (let pixel = 0; pixel < strength.length; pixel += 4) {
    const angle = ((rotation?.[pixel] ?? 0) / 255) * Math.PI * 2;
    output[pixel] = Math.round((Math.cos(angle) * 0.5 + 0.5) * 255);
    output[pixel + 1] = Math.round((Math.sin(angle) * 0.5 + 0.5) * 255);
    output[pixel + 2] = strength[pixel];
    output[pixel + 3] = 255;
  }
  return output;
}

export function specularLevelInAlpha(pixels: Uint8ClampedArray) {
  const packed = pixels.slice();
  for (let offset = 0; offset < packed.length; offset += 4)
    packed[offset + 3] = packed[offset];
  return packed;
}
