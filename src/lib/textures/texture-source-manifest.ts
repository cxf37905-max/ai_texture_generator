import voxelOrigins from './catalog/voxel-origins.json';
import glOrigins from './catalog/gl-origins.json';
import originalFiles from './catalog/original-files.json';
import type { SourceMaterialFile } from './source-material-maps';
import { materialOriginRecords } from './material-origin-records';
import { materialPresets, type TextureChannel } from './material-presets';
import { ambientMaterialManifest } from './ambient-material-archive';
import type {
  AuthorMaterialSettings,
  AuthorSettingsFile,
} from './author-material-settings';
import { polyMaterialManifest } from './poly-material-manifest';
import {
  cgbookcaseArchiveManifest,
  cgbookcaseRenderThumbnail,
} from './cgbookcase-material-manifest';
import {
  sharetexturesArchiveManifest,
  sharetexturesThumbnail,
} from './sharetextures-material-manifest';
import { sourceFileManifest } from './source-file-manifest';
import {
  textureCanArchiveManifest,
  textureCanMaterial,
} from './texturecan-material-manifest';
import {
  lazyTexturesManifest,
  lazyTexturesMaterial,
} from './lazytextures-material-manifest';

export interface SourceImage {
  url: string;
  encoding?: 'smoothness';
}
export type TextureSourceManifest = {
  authorSettings?: AuthorMaterialSettings;
  settingsFile?: AuthorSettingsFile;
} & (
  | {
      kind: 'images';
      channels: Partial<Record<TextureChannel | 'occlusion', SourceImage>>;
      files?: SourceMaterialFile[];
    }
  | {
      kind: 'archive';
      url: string;
      directUrl?: string;
      pathPrefix?: string;
      fetchHeaders?: Record<string, string>;
    }
);

const textureCanArchives: Record<string, string> = {
  SurfaceHumanSkin:
    'https://www.texturecan.com/downloads/skin_0001/skin_0001_2k_WJhhCE.zip',
  SurfaceSnakeScales:
    'https://www.texturecan.com/downloads/others_0033/others_0033_2k_NgGCr8.zip',
  SurfaceCrocodile:
    'https://www.texturecan.com/downloads/fabric_0013/fabric_0013_2k_k7KnRR.zip',
};
export function sourceMaterialAsset(asset: string) {
  const external = /^external-([A-Za-z][A-Za-z0-9_]{0,99})$/.exec(asset);
  if (!external && !materialPresets.some((preset) => preset.asset === asset))
    throw new Error(`Unknown material source: ${asset}.`);
  return external ? external[1] : asset.split('/')[0];
}
export async function textureSourceManifest(
  asset: string,
  size: 1024 | 2048
): Promise<TextureSourceManifest> {
  const canonical = sourceMaterialAsset(asset);
  const record = materialOriginRecords[canonical];
  if (canonical.startsWith('tc_')) return textureCanArchiveManifest(canonical);
  if (canonical.startsWith('lt_')) return lazyTexturesManifest(canonical);
  if (canonical.startsWith('gl_')) {
    // gl-origins.json 的键自带 gl_ 前缀，直接用 canonical 查。
    const original = (
      glOrigins as Record<
        string,
        Partial<
          Record<
            | 'color'
            | 'normal'
            | 'height'
            | 'roughness'
            | 'metalness'
            | 'occlusion',
            string
          >
        >
      >
    )[canonical];
    if (!original?.color || !original.normal)
      throw new Error(`Unknown stylized library material: ${canonical}.`);
    return {
      kind: 'images',
      channels: Object.fromEntries(
        (
          [
            'color',
            'normal',
            'height',
            'roughness',
            'metalness',
            'occlusion',
          ] as const
        )
          .filter((channel) => original[channel])
          .map((channel) => [channel, { url: original[channel]! }])
      ),
    };
  }
  if (canonical.startsWith('vx_')) {
    const original = (
      voxelOrigins as Record<string, Partial<Record<TextureChannel, string>>>
    )[canonical.slice(3)];
    if (!original) throw new Error(`Unknown voxel material: ${canonical}.`);
    return {
      kind: 'images',
      channels: Object.fromEntries(
        Object.entries(original).map(([channel, url]) => [
          channel,
          {
            url,
            ...(channel === 'roughness' ? { encoding: 'smoothness' } : {}),
          },
        ])
      ),
    };
  }
  if (canonical.startsWith('cg_'))
    return cgbookcaseArchiveManifest(canonical, size);
  if (canonical.startsWith('st_'))
    return sharetexturesArchiveManifest(canonical, size);
  if (!record)
    return textureCanArchives[canonical]
      ? { kind: 'archive', url: textureCanArchives[canonical] }
      : ambientMaterialManifest(canonical, size);
  const channels: Partial<Record<TextureChannel | 'occlusion', SourceImage>> =
    {};
  for (const channel of [
    'color',
    'normal',
    'height',
    'roughness',
    'metalness',
  ] as const) {
    const url = record[channel];
    if (url)
      channels[channel] = {
        url,
        ...(channel === 'roughness' && record.roughnessEncoding
          ? { encoding: record.roughnessEncoding }
          : {}),
      };
  }
  return { kind: 'images', channels };
}
export function textureSourceThumbnail(asset: string) {
  const canonical = sourceMaterialAsset(asset);
  if (canonical.startsWith('tc_'))
    return textureCanMaterial(canonical).thumbnail;
  if (canonical.startsWith('lt_'))
    return lazyTexturesMaterial(canonical).thumbnail;
  if (canonical.startsWith('gl_')) {
    const original = (
      glOrigins as Record<string, { thumbnail?: string; color?: string }>
    )[canonical];
    return original?.thumbnail ?? original?.color;
  }
  if (canonical.startsWith('ph_'))
    return `https://cdn.polyhaven.com/asset_img/thumbs/${canonical.slice(3)}.png?width=128&height=128&format=webp`;
  if (canonical.startsWith('cg_')) return cgbookcaseRenderThumbnail(canonical);
  if (canonical.startsWith('st_')) return sharetexturesThumbnail(canonical);
  const textureCanNames: Record<string, string> = {
    SurfaceHumanSkin: 'skin_0001',
    SurfaceSnakeScales: 'others_0033',
    SurfaceCrocodile: 'fabric_0013',
  };
  if (textureCanNames[canonical]) {
    const name = textureCanNames[canonical];
    return `https://www.texturecan.com/img/textures/${name}/${name}_plane_600.png`;
  }
  return (
    materialOriginRecords[canonical]?.thumbnail ??
    (canonical.startsWith('Voxel')
      ? materialOriginRecords[canonical]?.color
      : undefined) ??
    `https://acg-media.struffelproductions.com/file/ambientCG-Web/media/thumbnail/128-PNG/${canonical}.png`
  );
}

export async function resolveTextureSourceManifest(
  asset: string,
  size: 1024 | 2048
): Promise<TextureSourceManifest> {
  const canonical = sourceMaterialAsset(asset);
  if (!canonical.startsWith('ph_')) {
    const manifest = await textureSourceManifest(asset, size);
    if (manifest.kind === 'images')
      return sourceFileManifest(
        canonical,
        manifest.files ??
          (originalFiles as Record<string, SourceMaterialFile[]>)[canonical] ??
          []
      );
    return manifest;
  }
  return polyMaterialManifest(canonical.slice(3), size);
}
