import type { SourceMaterial } from './source-material-maps';
import { sourceChannelDimensions } from './texture-channel-pixels';
import { adjustedMaterialFiles } from './adjust-material-source';
import { hasColorAdjustments } from './material-color-adjustments';
import {
  defaultMaterialSettings,
  type MaterialSettings,
  type TextureSurfacePixels,
} from './material-presets';
import { transformMaterial } from './transform-material';

// 平面预览只处理当前选中的一张图，不重复生成整套下载文件。
export async function materialMapImage(
  source: SourceMaterial,
  settings: MaterialSettings,
  mapId: string,
  baseRoughness: number
) {
  const map = source.maps.find((map) => map.id === mapId);
  if (!map) throw new Error(`Unknown texture map: ${mapId}.`);
  if (map.label === 'Reference image') return map.image;
  const baseline = defaultMaterialSettings(settings.material);
  const channel =
    map.channel ??
    (map.label === 'Normal · DirectX'
      ? 'normal'
      : /smooth|gloss/i.test(map.filename)
        ? 'roughness'
        : undefined);
  const spatial =
    settings.repeats !== 1 || settings.rotation !== 0 || settings.seed !== 0;
  const changed =
    (channel === 'color' && hasColorAdjustments(settings)) ||
    (channel === 'normal' && (settings.detailStrength ?? 1) !== 1) ||
    (channel === 'roughness' &&
      (settings.roughness !== baseline.roughness ||
        (settings.roughnessAdjustment ?? 0) !== 0)) ||
    (channel === 'height' && settings.relief !== baseline.relief);
  if (!spatial && !changed) return map.image;
  let pixels: Partial<TextureSurfacePixels> = {};
  let heightSamples: Float32Array | undefined;
  if (channel && source.pixels[channel]) {
    const { width, height } = sourceChannelDimensions(source, channel);
    if (channel === 'height') heightSamples = new Float32Array(width * height);
    pixels = transformMaterial(
      { [channel]: source.pixels[channel] },
      width,
      settings,
      baseRoughness,
      width,
      heightSamples,
      channel === 'height' ? source.precisionHeight : undefined,
      0.5,
      height
    );
  }
  const prepared = await adjustedMaterialFiles(
    { ...source, maps: [map] },
    pixels,
    heightSamples,
    settings,
    baseline
  );
  return prepared.maps[0].image;
}
