import type {
  MaterialSettings,
  TexturePixels,
  TextureSurfacePixels,
} from './material-presets';
import {
  defaultMaterialSettings,
  maxMaterialRelief,
  maxSurfaceDetailStrength,
} from './material-presets';
import { materialImageSampling } from './material-image-sampling';
import {
  adjustMaterialColorPixel,
  materialColorAdjustments,
} from './material-color-adjustments';
import {
  adjustedRoughness,
  materialRoughnessAdjustment,
} from './material-roughness-adjustments';

const clampByte = (value: number) =>
  Math.max(0, Math.min(255, Math.round(value)));

export function validateMaterialSettings(
  settings: MaterialSettings,
  size: number
) {
  if (!Number.isInteger(size) || size < 1 || size > 4096)
    throw new Error(`Unsupported texture resolution: ${size}.`);
  if (!/^#[0-9a-f]{6}$/i.test(settings.tint))
    throw new Error(`Invalid color value: ${settings.tint}.`);
  if (
    !Number.isFinite(settings.roughness) ||
    settings.roughness < 0 ||
    settings.roughness > 1
  )
    throw new Error(
      `roughness must be between 0 and 1: ${settings.roughness}.`
    );
  if (
    !Number.isFinite(settings.relief) ||
    settings.relief < 0 ||
    settings.relief > maxMaterialRelief
  )
    throw new Error(
      `Relief strength must be between 0 and ${maxMaterialRelief}: ${settings.relief}.`
    );
  if (settings.stoneWall) {
    for (const [key, value] of Object.entries(settings.stoneWall)) {
      if (!Number.isFinite(value) || value < 0 || value > 1)
        throw new Error(`${key} must be between 0 and 1: ${value}.`);
    }
  }
  if (
    !Number.isFinite(settings.repeats) ||
    (settings.repeats >= 1 && !Number.isInteger(settings.repeats)) ||
    settings.repeats < 1 / 6 ||
    settings.repeats > 12
  )
    throw new Error(`Unsupported repeat count: ${settings.repeats}.`);
  for (const [key, value, min, max] of [
    ['tintStrength', settings.tintStrength, -1, 1],
    ['brightness', settings.brightness ?? 0, -1, 1],
    ['saturation', settings.saturation ?? 1, 0, 2],
    [
      'detailStrength',
      settings.detailStrength ?? 1,
      0,
      maxSurfaceDetailStrength,
    ],
    ['roughnessAdjustment', settings.roughnessAdjustment ?? 0, -1, 1],
  ] as const) {
    if (!Number.isFinite(value) || value < min || value > max)
      throw new Error(`${key} must be between ${min} and ${max}: ${value}.`);
  }
  if (![0, 90, 180, 270].includes(settings.rotation))
    throw new Error(`Unsupported texture rotation: ${settings.rotation}.`);
  if (
    !Number.isInteger(settings.seed) ||
    settings.seed < 0 ||
    settings.seed > 2147483647
  )
    throw new Error(`Invalid variation seed: ${settings.seed}.`);
}

export function transformMaterial<
  Channels extends Partial<TextureSurfacePixels>,
>(
  source: Channels,
  size: number,
  settings: MaterialSettings,
  baseRoughness: number,
  outputSize = size,
  previewHeight?: Float32Array,
  sourceHeight?: Float32Array,
  heightMidlevel = 0.5,
  sourceImageHeight = size,
  outputImageHeight = sourceImageHeight === size
    ? outputSize
    : sourceImageHeight
): Channels {
  const sourcePixels: Partial<TextureSurfacePixels> = source;
  validateMaterialSettings(settings, size);
  const sampling = materialImageSampling(
    size,
    sourceImageHeight,
    settings,
    outputSize,
    outputImageHeight
  );
  const outputPixels = sampling.width * sampling.height;
  const heightCenter = heightMidlevel * 255;
  if (previewHeight && previewHeight.length !== outputPixels)
    throw new Error(
      `Invalid preview height sample count: ${previewHeight.length}.`
    );
  if (sourceHeight && sourceHeight.length !== size * sourceImageHeight)
    throw new Error(
      `Invalid source height sample count: ${sourceHeight.length}.`
    );
  for (const channel of Object.keys(source) as (keyof TexturePixels)[]) {
    if (sourcePixels[channel]?.length !== size * sourceImageHeight * 4)
      throw new Error(
        `Invalid ${channel} image length: ${sourcePixels[channel]?.length}.`
      );
  }
  const output = Object.fromEntries(
    Object.keys(source).map((key) => [
      key,
      new Uint8ClampedArray(outputPixels * 4),
    ])
  ) as Partial<TextureSurfacePixels>;
  const colorControls = materialColorAdjustments(settings);
  const baselineRelief = defaultMaterialSettings(settings.material).relief;
  const relief =
    settings.relief === baselineRelief
      ? 1
      : baselineRelief > 0
        ? settings.relief / baselineRelief
        : settings.relief;
  const roughnessControl = materialRoughnessAdjustment(settings, baseRoughness);
  const detail = settings.detailStrength ?? 1;
  const channels = Object.keys(output) as (keyof TexturePixels)[];
  const additionalChannels = Object.keys(source).filter(
    (channel) =>
      !['color', 'normal', 'roughness', 'height', 'metalness'].includes(channel)
  ) as (keyof TextureSurfacePixels)[];
  for (let y = 0; y < sampling.height; y++) {
    for (let x = 0; x < sampling.width; x++) {
      const destination = (y * sampling.width + x) * 4;
      const index = sampling.index(x, y);
      const origin = index * 4;
      if (source.color && output.color)
        adjustMaterialColorPixel(
          source.color,
          origin,
          output.color,
          destination,
          colorControls
        );
      if (source.normal && output.normal) {
        let nx = (source.normal[origin] / 127.5 - 1) * detail;
        let ny = (source.normal[origin + 1] / 127.5 - 1) * detail;
        const nz = Math.max(0.001, source.normal[origin + 2] / 127.5 - 1);
        if (settings.rotation === 90) [nx, ny] = [ny, -nx];
        if (settings.rotation === 180) [nx, ny] = [-nx, -ny];
        if (settings.rotation === 270) [nx, ny] = [-ny, nx];
        const length = Math.hypot(nx, ny, nz);
        output.normal[destination] = clampByte((nx / length + 1) * 127.5);
        output.normal[destination + 1] = clampByte((ny / length + 1) * 127.5);
        output.normal[destination + 2] = clampByte((nz / length + 1) * 127.5);
        if (detail === 1 && settings.rotation === 0) {
          output.normal.set(
            source.normal.subarray(origin, origin + 3),
            destination
          );
        }
      }
      if (source.height && output.height) {
        const originalHeight = sourceHeight
          ? sourceHeight[origin / 4] * 255
          : source.height[origin];
        const heightValue =
          relief === 1
            ? originalHeight
            : heightCenter + (originalHeight - heightCenter) * relief;
        const height = clampByte(heightValue);
        if (previewHeight) previewHeight[destination / 4] = heightValue / 255;
        for (let c = 0; c < 3; c++) output.height[destination + c] = height;
      }
      for (let c = 0; c < 3; c++) {
        if (source.roughness && output.roughness)
          output.roughness[destination + c] = clampByte(
            adjustedRoughness(
              source.roughness[origin] / 255,
              roughnessControl
            ) * 255
          );
        if (source.metalness && output.metalness)
          output.metalness[destination + c] = source.metalness[origin + c];
        for (const channel of additionalChannels) {
          const destinationPixels = output[channel];
          const sourceChannelPixels = source[channel];
          if (destinationPixels && sourceChannelPixels)
            destinationPixels[destination + c] =
              sourceChannelPixels[origin + c];
        }
      }
      for (const channel of channels)
        output[channel]![destination + 3] = sourcePixels[channel]![origin + 3];
      if (settings.rotation !== 0 && output.anisotropyRotation) {
        const angle = Math.round(
          ((source.anisotropyRotation![origin] / 255 +
            settings.rotation / 360) %
            1) *
            255
        );
        for (let c = 0; c < 3; c++)
          output.anisotropyRotation[destination + c] = angle;
      }
    }
  }
  return output as Channels;
}
