import type { MaterialSettings } from './material-presets';

export function materialColorAdjustments(
  settings: Pick<
    MaterialSettings,
    'tint' | 'tintStrength' | 'brightness' | 'saturation'
  >
) {
  const tint = [1, 3, 5].map(
    (offset) =>
      Number.parseInt(settings.tint.slice(offset, offset + 2), 16) / 255
  );
  const selectedTint =
    settings.tintStrength < 0 ? tint.map((channel) => 1 - channel) : tint;
  const peak = Math.max(...selectedTint, 0.001);
  return {
    tint: selectedTint.map((channel) => channel / peak),
    strength: Math.abs(settings.tintStrength),
    brightness: settings.brightness ?? 0,
    saturation: settings.saturation ?? 1,
  };
}

export function adjustMaterialColorPixel(
  source: Uint8ClampedArray,
  origin: number,
  output: Uint8ClampedArray,
  destination: number,
  controls: ReturnType<typeof materialColorAdjustments>
) {
  if (
    controls.strength === 0 &&
    controls.brightness === 0 &&
    controls.saturation === 1
  ) {
    output[destination] = source[origin];
    output[destination + 1] = source[origin + 1];
    output[destination + 2] = source[origin + 2];
    return;
  }
  const luminance =
    (source[origin] * 0.2126 +
      source[origin + 1] * 0.7152 +
      source[origin + 2] * 0.0722) /
    255;
  const red =
    (source[origin] / 255) * (1 - controls.strength) +
    luminance * controls.tint[0] * controls.strength;
  const green =
    (source[origin + 1] / 255) * (1 - controls.strength) +
    luminance * controls.tint[1] * controls.strength;
  const blue =
    (source[origin + 2] / 255) * (1 - controls.strength) +
    luminance * controls.tint[2] * controls.strength;
  const gray = red * 0.2126 + green * 0.7152 + blue * 0.0722;
  for (let channel = 0; channel < 3; channel++) {
    const saturated =
      gray +
      ((channel === 0 ? red : channel === 1 ? green : blue) - gray) *
        controls.saturation;
    const value =
      controls.brightness >= 0
        ? saturated + (1 - saturated) * controls.brightness
        : saturated * (1 + controls.brightness);
    output[destination + channel] = Math.round(
      Math.max(0, Math.min(1, value)) * 255
    );
  }
}

export function hasColorAdjustments(settings: MaterialSettings) {
  return (
    settings.tintStrength !== 0 ||
    (settings.brightness ?? 0) !== 0 ||
    (settings.saturation ?? 1) !== 1
  );
}
