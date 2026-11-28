// LabPBR 金属编号和折射参数：https://shaderlabs.org/wiki/LabPBR_Material_Standard
const metalOptics = [
  [
    [2.9114, 2.9497, 2.5845],
    [3.0893, 2.9318, 2.767],
  ],
  [
    [0.18299, 0.42108, 1.3734],
    [3.4242, 2.3459, 1.7704],
  ],
  [
    [1.3456, 0.96521, 0.61722],
    [7.4746, 6.3995, 5.3031],
  ],
  [
    [3.1071, 3.1812, 2.323],
    [3.3314, 3.3291, 3.135],
  ],
  [
    [0.27105, 0.67693, 1.3164],
    [3.6092, 2.6248, 2.2921],
  ],
  [
    [1.91, 1.83, 1.44],
    [3.51, 3.4, 3.18],
  ],
  [
    [2.3757, 2.0847, 1.8453],
    [4.2655, 3.7153, 3.1365],
  ],
  [
    [0.15943, 0.14512, 0.13547],
    [3.9291, 3.19, 2.3808],
  ],
] as const;

export function hardcodedMetalPixels(
  encoded: Uint8ClampedArray,
  color: Uint8ClampedArray
) {
  if (encoded.length !== color.length)
    throw new Error(
      'Metal type and base color maps have different dimensions.'
    );
  const metalness = new Uint8ClampedArray(encoded.length);
  const specular = new Uint8ClampedArray(encoded.length);
  for (let pixel = 0; pixel < encoded.length; pixel += 4) {
    const code = encoded[pixel];
    const metal = code >= 230;
    const optics = metalOptics[code - 230];
    for (let channel = 0; channel < 3; channel++) {
      metalness[pixel + channel] = metal ? 255 : 0;
      const srgb = color[pixel + channel] / 255;
      const tint =
        srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
      const reflectance = !metal
        ? 0.04
        : optics
          ? (((optics[0][channel] - 1) ** 2 + optics[1][channel] ** 2) /
              ((optics[0][channel] + 1) ** 2 + optics[1][channel] ** 2)) *
            tint
          : tint;
      const output =
        reflectance <= 0.0031308
          ? reflectance * 12.92
          : 1.055 * reflectance ** (1 / 2.4) - 0.055;
      specular[pixel + channel] = Math.round(output * 255);
    }
    specular[pixel + 3] = metalness[pixel + 3] = 255;
  }
  return { metalness, specular };
}
