import type {
  MaterialSettings,
  TextureSurfacePixels,
} from './material-presets';
import type { SourceMaterial } from './source-material-maps';
import { readPngRaster, writePngRaster } from './png-raster';
import { materialImageSampling } from './material-image-sampling';
import { hasColorAdjustments } from './material-color-adjustments';
import {
  sampleChannelAtSize,
  sourceChannelDimensions,
} from './texture-channel-pixels';

function spatialChange(settings: MaterialSettings) {
  return (
    settings.repeats !== 1 || settings.rotation !== 0 || settings.seed !== 0
  );
}

// 未接入模型的合并图、遮罩和另一种法线也必须移动同一块区域。
export function movePngSamples(bytes: Uint8Array, settings: MaterialSettings) {
  const raster = readPngRaster(bytes);
  const { width, height, channels, bitDepth } = raster;
  const sampling = materialImageSampling(width, height, settings);
  const bits = channels * bitDepth;
  const stride = Math.ceil((width * bits) / 8);
  const outputStride = Math.ceil((sampling.width * bits) / 8);
  const pixels = new Uint8Array(outputStride * sampling.height);
  for (let y = 0; y < sampling.height; y++)
    for (let x = 0; x < sampling.width; x++) {
      const index = sampling.index(x, y);
      const u = index % width;
      const v = Math.floor(index / width);
      if (bits >= 8) {
        const origin = v * stride + (u * bits) / 8,
          target = y * outputStride + (x * bits) / 8;
        pixels.set(raster.pixels.subarray(origin, origin + bits / 8), target);
      } else {
        const value =
          (raster.pixels[v * stride + ((u * bits) >>> 3)] >>>
            (8 - bits - ((u * bits) % 8))) &
          ((1 << bits) - 1);
        pixels[y * outputStride + ((x * bits) >>> 3)] |=
          value << (8 - bits - ((x * bits) % 8));
      }
    }
  return writePngRaster({
    ...raster,
    width: sampling.width,
    height: sampling.height,
    pixels,
  });
}

export function heightSamplesToPng(
  height: Float32Array,
  size: number,
  imageHeight = size
) {
  const pixels = new Uint8Array(size * imageHeight * 2);
  const view = new DataView(pixels.buffer);
  for (let i = 0; i < height.length; i++) {
    const value = Math.round(Math.max(0, Math.min(1, height[i])) * 65535);
    view.setUint16(i * 2, value);
    height[i] = value / 65535;
  }
  return writePngRaster({
    width: size,
    height: imageHeight,
    bitDepth: 16,
    colorType: 0,
    channels: 1,
    pixels,
    chunks: [],
  });
}

async function rgbaPng(
  pixels: Uint8ClampedArray,
  size: number,
  height: number
) {
  return writePngRaster({
    width: size,
    height,
    channels: 4,
    colorType: 6,
    bitDepth: 8,
    pixels: new Uint8Array(pixels),
    chunks: [],
  });
}

export async function adjustedMaterialFiles(
  source: SourceMaterial,
  pixels: Partial<TextureSurfacePixels>,
  height: Float32Array | undefined,
  settings: MaterialSettings,
  baseline: MaterialSettings
) {
  const spatial = spatialChange(settings);
  const relief = settings.relief !== baseline.relief;
  const detail =
    (settings.detailStrength ?? 1) !== (baseline.detailStrength ?? 1);
  const roughness =
    settings.roughness !== baseline.roughness ||
    (settings.roughnessAdjustment ?? 0) !== 0;
  const files: SourceMaterial['files'] = {};
  const maps: SourceMaterial['maps'] = [];
  for (const map of source.maps) {
    let bytes = source.files[map.filename];
    let name = map.filename;
    const channel = map.channel;
    const dimensionChannel =
      channel ?? (map.label === 'Normal · DirectX' ? 'normal' : 'roughness');
    const sourceDimensions = sourceChannelDimensions(source, dimensionChannel);
    const dimensions = map.dimensions ?? sourceDimensions;
    const quarterTurn = settings.rotation === 90 || settings.rotation === 270;
    const width = quarterTurn ? dimensions.height : dimensions.width;
    const imageHeight = quarterTurn ? dimensions.width : dimensions.height;
    const outputSourceDimensions = quarterTurn
      ? { width: sourceDimensions.height, height: sourceDimensions.width }
      : sourceDimensions;
    const outputDimensions = { width, height: imageHeight };
    const rewrite =
      channel &&
      (spatial ||
        (channel === 'color' && hasColorAdjustments(settings)) ||
        (channel === 'normal' && detail) ||
        (channel === 'height' && relief) ||
        (channel === 'roughness' && roughness));
    if (rewrite && pixels[channel]) {
      name = name.replace(/\.[^.]+$/, '.png');
      bytes =
        channel === 'height' && height
          ? heightSamplesToPng(height, width, imageHeight)
          : await rgbaPng(pixels[channel]!, width, imageHeight);
    } else if (
      !channel &&
      /smooth|gloss/i.test(name) &&
      roughness &&
      pixels.roughness
    ) {
      const smoothness = sampleChannelAtSize(
        pixels.roughness,
        outputSourceDimensions,
        outputDimensions
      ).slice();
      for (let i = 0; i < smoothness.length; i += 4)
        for (let c = 0; c < 3; c++) smoothness[i + c] = 255 - smoothness[i + c];
      name = name.replace(/\.[^.]+$/, '.png');
      bytes = await rgbaPng(smoothness, width, imageHeight);
    } else if (
      !channel &&
      map.label === 'Normal · DirectX' &&
      (detail || settings.rotation !== 0) &&
      pixels.normal
    ) {
      const directX = sampleChannelAtSize(
        pixels.normal,
        outputSourceDimensions,
        outputDimensions
      ).slice();
      for (let i = 1; i < directX.length; i += 4) directX[i] = 255 - directX[i];
      name = name.replace(/\.[^.]+$/, '.png');
      bytes = await rgbaPng(directX, width, imageHeight);
    } else if (spatial && map.label !== 'Reference image') {
      if (bytes[0] !== 137 || bytes[1] !== 80) {
        const bitmap = await createImageBitmap(map.image, {
          colorSpaceConversion: 'none',
        });
        try {
          const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
          const context = canvas.getContext('2d');
          if (!context)
            throw new Error('This browser cannot adjust material images.');
          context.drawImage(bitmap, 0, 0);
          bytes = new Uint8Array(
            await (
              await canvas.convertToBlob({ type: 'image/png' })
            ).arrayBuffer()
          );
        } finally {
          bitmap.close();
        }
      }
      bytes = movePngSamples(bytes, settings);
      name = name.replace(/\.[^.]+$/, '.png');
    }
    if (files[name])
      throw new Error(`Duplicate adjusted material filename: ${name}.`);
    files[name] = bytes;
    maps.push({
      ...map,
      filename: name,
      adjusted: bytes !== source.files[map.filename],
      image: new Blob([new Uint8Array(bytes)]),
      ...(map.label !== 'Reference image' && { dimensions: outputDimensions }),
    });
  }
  return { files, maps };
}
