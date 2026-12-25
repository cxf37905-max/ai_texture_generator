import {
  defaultMaterialSettings,
  getMaterialPreset,
  type MaterialSettings,
  type TextureSurfacePixels,
} from './material-presets';
import { adjustedMaterialFiles } from './adjust-material-source';
import { previewMapsWithPackedOcclusion } from './author-map-roles';
import type { SourceMaterial } from './source-material-maps';
import type {
  TextureWorkerRequest,
  TextureWorkerResponse,
} from './material-worker-messages';
import { renderTextureMap } from './texture-image';
import {
  transformMaterial,
  validateMaterialSettings,
} from './transform-material';
import { renderTextureThumbnailStrip } from './texture-thumbnail-strip';
import { registerExternalMaterial } from './external-materials';

import { readSourceMaterial } from './read-source-material';
import { acceptPreviewDownloads } from './preview-download';
import { isDefaultMaterialSource } from './default-material-source';
import { hasMaterialAdjustments } from './export-textures';
import { materialImageExportSettings } from './material-image-export-settings';
import { materialMapImage } from './material-map-image';
import {
  studioDefaultRepeats,
  studioMaterialRenderSettings,
} from './studio-material-profile';
import {
  nativeMaterialPixels,
  sampleChannelAtSize,
  sourceChannelDimensions,
} from './texture-channel-pixels';

let previewSource: { key: string; pixels: Promise<SourceMaterial> } | undefined;

// 单个半透明像素（抗锯齿边缘、噪点）不代表整体透明，占比超过 1% 才启用透明混合。
function hasMeaningfulAlpha(rgba: Uint8ClampedArray) {
  let faded = 0;
  for (let offset = 3; offset < rgba.length; offset += 4)
    if (rgba[offset] < 250) faded++;
  return faded / (rgba.length / 4) > 0.01;
}

function adjustSourcePixels(
  source: SourceMaterial,
  settings: MaterialSettings,
  baseRoughness: number,
  midlevel: number
) {
  const groups = new Map<
    string,
    { width: number; height: number; pixels: Partial<TextureSurfacePixels> }
  >();
  for (const channel of Object.keys(
    source.pixels
  ) as (keyof TextureSurfacePixels)[]) {
    const { width, height } = sourceChannelDimensions(source, channel);
    const key = `${width}x${height}`;
    const group = groups.get(key) ?? { width, height, pixels: {} };
    group.pixels[channel] = source.pixels[channel];
    groups.set(key, group);
  }
  const pixels = { ...source.pixels };
  const heightSize = sourceChannelDimensions(source, 'height');
  const height = source.pixels.height
    ? new Float32Array(heightSize.width * heightSize.height)
    : undefined;
  for (const group of groups.values()) {
    const heightGroup = Boolean(group.pixels.height);
    Object.assign(
      pixels,
      transformMaterial(
        group.pixels,
        group.width,
        settings,
        baseRoughness,
        group.width,
        heightGroup ? height : undefined,
        heightGroup ? source.precisionHeight : undefined,
        midlevel,
        group.height
      )
    );
  }
  return { pixels, height };
}

self.onmessage = async ({
  data: request,
}: MessageEvent<
  TextureWorkerRequest & { id: number; downloads?: Record<string, MessagePort> }
>) => {
  const { id } = request;
  if (request.downloads && Object.keys(request.downloads).length)
    acceptPreviewDownloads(request.downloads);
  try {
    if (request.type === 'thumbnails') {
      // 直接使用 3D 已下载的原图，不再取图，也不影响导出使用的原始文件。
      const result = await renderTextureThumbnailStrip(
        {},
        request.size,
        request.maps
      );
      self.postMessage({ id, result } satisfies TextureWorkerResponse);
      return;
    }
    const { settings, assetRoot, size } = request;
    if (request.externalPreset)
      registerExternalMaterial(request.externalPreset);
    validateMaterialSettings(settings, size);
    const preset = getMaterialPreset(settings.material);
    if (!preset.asset)
      throw new Error(
        'Please select a material with a complete set of source texture maps.'
      );
    const defaultPreview =
      request.type === 'preview' &&
      isDefaultMaterialSource(preset.asset, size, true);
    const key = `${preset.id}:${size}${defaultPreview ? ':preview' : ''}`;
    let lastUpdate = -Infinity;
    let lastPercent: number | null = null;
    function reportDownload(percent: number | null) {
      const now = performance.now();
      // Keep stalled-request detection active even without a known total.
      if (now - lastUpdate < 120 && percent !== 100 && percent !== null) return;
      if (percent === lastPercent && now - lastUpdate < 1000) return;
      lastUpdate = now;
      lastPercent = percent;
      self.postMessage({ id, percent } satisfies TextureWorkerResponse);
    }
    const source: Promise<SourceMaterial> =
      previewSource?.key === key
        ? previewSource.pixels
        : readSourceMaterial(
            preset.asset,
            size,
            preset.metallic,
            assetRoot,
            defaultPreview,
            'sourceManifest' in preset ? preset.sourceManifest : undefined,
            reportDownload
          ).catch((error) => {
            if (previewSource?.pixels === source) previewSource = undefined;
            throw error;
          });
    if (previewSource?.pixels !== source) {
      previewSource = { key, pixels: source };
    }

    const original = await source;
    const actualSize = original.size;
    const actualHeight = original.height ?? actualSize;
    const renderSettings = studioMaterialRenderSettings(
      settings.material,
      settings.relief,
      Boolean(original.pixels.hardcodedMetal) ||
        original.maps.some((map) => map.channel === 'metalness'),
      request.previewShape,
      settings.detailStrength ?? 1
    );
    if (!original.pixels.height) renderSettings.displacement.scale = 0;
    if (!original.pixels.roughness)
      renderSettings.roughness = settings.roughness;
    if (request.type !== 'preview') {
      const baseline = defaultMaterialSettings(settings.material);
      if (request.type === 'map') {
        if (!request.channel) throw new Error('No texture map was selected.');
        const image = await materialMapImage(
          original,
          {
            ...settings,
            repeats: settings.repeats / studioDefaultRepeats,
            relief: baseline.relief,
          },
          request.channel,
          preset.roughness
        );
        const result = await renderTextureMap(image, actualSize, request.tiled);
        self.postMessage({ id, result } satisfies TextureWorkerResponse);
        return;
      }
      const imageSettings = materialImageExportSettings(settings);
      const adjusted = hasMaterialAdjustments(imageSettings);
      const { pixels, height } = adjusted
        ? adjustSourcePixels(
            original,
            imageSettings,
            preset.roughness,
            renderSettings.displacement.midlevel
          )
        : { pixels: original.pixels, height: undefined };
      const prepared = adjusted
        ? await adjustedMaterialFiles(
            original,
            pixels,
            height,
            imageSettings,
            baseline
          )
        : original;
      const { createMaterialDownload } = await import('./export-textures');
      // 细纹强度已经写入导出的法线图，材质节点保持 1，避免再次放大。
      renderSettings.normalStrength = 1;
      const result = await createMaterialDownload(
        {
          size: actualSize,
          height: actualHeight,
          pixels: nativeMaterialPixels(original, pixels),
          original: !adjusted,
          maps: prepared.maps,
          originalFiles: prepared.files,
          renderSettings,
        },
        settings,
        request.target
      );
      self.postMessage({ id, result } satisfies TextureWorkerResponse);
      return;
    }
    const thumbnailStrip = defaultPreview
      ? undefined
      : await renderTextureThumbnailStrip(
          original.pixels,
          actualSize,
          original.maps,
          actualHeight,
          original.channelDimensions
        );
    const sourcePixels = original.pixels;
    const colorSize = sourceChannelDimensions(original, 'color');
    const anisotropySize = sourceChannelDimensions(
      original,
      'anisotropyStrength'
    );
    const originalPreview = {
      // 复用材质线程已解码的原始高度，避免渲染线程在转动时重复解压 16 位 PNG。
      decodedHeight:
        defaultPreview && original.precisionHeight
          ? new Blob([original.precisionHeight as Float32Array<ArrayBuffer>])
          : undefined,
      maps: previewMapsWithPackedOcclusion(preset.asset, original.maps),
      dimensions: { width: actualSize, height: actualHeight },
      pixelDimensions: original.channelDimensions,
      colorAlpha: hasMeaningfulAlpha(sourcePixels.color),
      pixels: {
        roughness: original.maps.some((map) => map.channel === 'roughness')
          ? undefined
          : sourcePixels.roughness,
        normal: original.maps.some((map) => map.channel === 'normal')
          ? undefined
          : sourcePixels.normal,
        color: sourcePixels.hardcodedMetal ? sourcePixels.color : undefined,
        hardcodedMetal: sourcePixels.hardcodedMetal
          ? sampleChannelAtSize(
              sourcePixels.hardcodedMetal,
              sourceChannelDimensions(original, 'hardcodedMetal'),
              colorSize
            )
          : undefined,
        specularLevel: sourcePixels.specularLevel,
        anisotropyStrength: sourcePixels.anisotropyStrength,
        anisotropyRotation:
          sourcePixels.anisotropyRotation && sourcePixels.anisotropyStrength
            ? sampleChannelAtSize(
                sourcePixels.anisotropyRotation,
                sourceChannelDimensions(original, 'anisotropyRotation'),
                anisotropySize
              )
            : undefined,
      },
    };
    self.postMessage({
      id,
      result: {
        size: actualSize,
        renderSettings,
        originalPreview,
        maps: original.maps,
        thumbnailStrip,
      },
    } satisfies TextureWorkerResponse);
  } catch (error) {
    self.postMessage({
      id,
      error:
        error instanceof Error
          ? error.message
          : 'Unable to load the material. Please try again.',
    } satisfies TextureWorkerResponse);
  }
};
