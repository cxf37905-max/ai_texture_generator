import { hasColorAdjustments } from './material-color-adjustments';
import { materialMapSettings } from './material-map-settings';
import {
  defaultMaterialSettings,
  type MaterialSettings,
  type TexturePreview,
} from './material-presets';

interface CachedMap {
  key: string;
  promise: Promise<Blob>;
  image?: Blob;
}

// 每张贴图只保留最近一组调整，不积累拖动滑杆时产生的旧图片。
const images = new WeakMap<TexturePreview, Map<string, CachedMap>>();

function mapRequest(
  preview: TexturePreview,
  settings: MaterialSettings,
  channel: string,
  tiled: boolean
) {
  const map = preview.maps.find((map) => map.id === channel);
  const adjusted = materialMapSettings(settings, map);
  const baseline = defaultMaterialSettings(settings.material);
  const original =
    !tiled &&
    adjusted.repeats === 1 &&
    adjusted.rotation === 0 &&
    adjusted.seed === 0 &&
    !hasColorAdjustments(adjusted) &&
    (adjusted.detailStrength ?? 1) === 1 &&
    adjusted.roughness === baseline.roughness &&
    (adjusted.roughnessAdjustment ?? 0) === 0
      ? map?.image
      : undefined;
  return {
    original,
    slot: `${channel}:${tiled}`,
    key: JSON.stringify(adjusted),
  };
}

export function cachedMaterialMap(
  preview: TexturePreview,
  settings: MaterialSettings,
  channel: string,
  tiled: boolean
) {
  const request = mapRequest(preview, settings, channel, tiled);
  if (request.original) return request.original;
  const cached = images.get(preview)?.get(request.slot);
  return cached?.key === request.key ? cached.image : undefined;
}

export function loadMaterialMap(
  preview: TexturePreview,
  settings: MaterialSettings,
  channel: string,
  tiled: boolean,
  create: () => Promise<Blob>
) {
  const request = mapRequest(preview, settings, channel, tiled);
  if (request.original) return Promise.resolve(request.original);
  const entries = images.get(preview) ?? new Map<string, CachedMap>();
  images.set(preview, entries);
  const cached = entries.get(request.slot);
  if (cached?.key === request.key) return cached.promise;
  const entry: CachedMap = {
    key: request.key,
    promise: create().then(
      (image) => {
        entry.image = image;
        return image;
      },
      (error) => {
        if (entries.get(request.slot) === entry) entries.delete(request.slot);
        throw error;
      }
    ),
  };
  entries.set(request.slot, entry);
  return entry.promise;
}
