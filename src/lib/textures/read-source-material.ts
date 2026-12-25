import { unzipSync } from 'fflate';
import { authorMapRole, authorScatteringSettings } from './author-map-roles';
import { bumpToNormalPixels } from './bump-normal-map';
import { cachedAuthorSettings } from './cached-author-settings';
import {
  defaultMaterialManifest,
  isDefaultMaterialSource,
} from './default-material-source';
import { readHeightPng } from './read-height-png';
import { downloadPreviewAsset } from './preview-download';
import { publicTextureImage } from './public-texture-url';
import {
  materialProgress,
  type FileProgress,
  type MaterialProgress,
} from './material-progress';
import { renameCgbookcaseNormalMap } from './cgbookcase-material-manifest';
import { textureChannels, type TextureSurfacePixels } from './material-presets';
import type { TextureSourceManifest } from './texture-source-manifest';
import {
  identifyMaterialMap,
  sourceImageFilename,
  type SourceMaterial,
  type MaterialMapPreview,
  type SourceMaterialFile,
  type TextureChannelDimensions,
} from './source-material-maps';

export function archiveTextureChannel(filename: string) {
  if (filename.startsWith('__MACOSX/') || !sourceImageFilename(filename))
    return;
  return identifyMaterialMap(filename).channel;
}

async function fetchMaterialFile(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(90000) });
  if (!response.ok)
    throw new Error(`Material file request failed (${response.status}).`);
  return response;
}

// 大图在慢速网络上可能持续传输几分钟，只有传输停滞才中断。
async function downloadMaterialFile(
  url: string,
  progress: FileProgress,
  direct = false
) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  let timer = setTimeout(abort, direct ? 8000 : 45000);
  if (!url.startsWith('blob:')) progress(0, 0);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      ...(direct && {
        credentials: 'omit' as const,
        referrerPolicy: 'no-referrer' as const,
        redirect: 'error' as const,
      }),
    });
    if (!response.ok || !response.body)
      throw new Error(`Material file request failed (${response.status}).`);
    let loaded = 0;
    const total = Number(
      response.headers.get('x-texture-bytes') ??
        response.headers.get('content-length')
    );
    const local = url.startsWith('blob:');
    if (!local) progress(0, total);
    const stream = response.body.pipeThrough(
      new TransformStream<Uint8Array, Uint8Array>({
        transform(chunk, output) {
          clearTimeout(timer);
          timer = setTimeout(abort, 45000);
          loaded += chunk.byteLength;
          if (!local) progress(loaded, total);
          output.enqueue(chunk);
        },
      })
    );
    const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    progress(bytes.length, bytes.length, true);
    return bytes;
  } finally {
    clearTimeout(timer);
  }
}

async function readSourceFiles(
  files: SourceMaterialFile[],
  concurrency: number,
  report?: MaterialProgress
) {
  const progress = materialProgress(files.length, report);
  const images = new Array<{ name: string; bytes: Uint8Array }>(files.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(concurrency, files.length) }, async () => {
      while (next < files.length) {
        const index = next++;
        const file = files[index];
        // 预览工作线程用 blob URL 启动，站内的私有贴图地址要先补齐网站域名。
        const url = file.url.startsWith('/')
          ? new URL(file.url, globalThis.location.origin).href
          : file.url;
        const direct = publicTextureImage(file.directUrl);
        images[index] = {
          name: file.name,
          bytes: direct
            ? await downloadMaterialFile(direct, progress[index], true).catch(
                () => downloadMaterialFile(url, progress[index])
              )
            : await downloadPreviewAsset(
                url,
                (address) => downloadMaterialFile(address, progress[index]),
                progress[index]
              ),
        };
      }
    })
  );
  return images;
}

async function sampleMaterialImage(
  blob: Blob,
  size: number,
  pixelated: boolean,
  smoothness = false,
  dataMap = false,
  height = size
) {
  const bitmap = await createImageBitmap(blob, {
    colorSpaceConversion: dataMap ? 'none' : 'default',
  });
  const canvas = new OffscreenCanvas(size, height);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) {
    bitmap.close();
    throw new Error('This browser cannot read material images.');
  }
  context.imageSmoothingEnabled = !pixelated;
  if (bitmap.width !== size || bitmap.height !== height) {
    bitmap.close();
    throw new Error('The source material maps have incompatible dimensions.');
  }
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  const pixels = context.getImageData(0, 0, size, height).data;
  canvas.width = canvas.height = 1;
  if (smoothness)
    for (let i = 0; i < pixels.length; i += 4)
      pixels[i] = pixels[i + 1] = pixels[i + 2] = 255 - pixels[i];
  return pixels;
}

function safeImageName(filename: string) {
  const name = filename.replaceAll('\\', '/').split('/').at(-1);
  if (!name || name === '..')
    throw new Error(`Invalid image filename: ${filename}`);
  return name;
}

async function materialImageDimensions(bytes: Uint8Array) {
  if (bytes[0] === 137 && bytes[1] === 80) {
    const header = new DataView(
      bytes.buffer,
      bytes.byteOffset,
      bytes.byteLength
    );
    return { width: header.getUint32(16), height: header.getUint32(20) };
  }
  const image = await createImageBitmap(new Blob([new Uint8Array(bytes)]), {
    colorSpaceConversion: 'none',
  });
  const dimensions = { width: image.width, height: image.height };
  image.close();
  return dimensions;
}

export async function readSourceMaterial(
  asset: string,
  size: number,
  _metallic: boolean,
  root: string,
  preview = false,
  providedManifest?: TextureSourceManifest,
  report?: MaterialProgress
): Promise<SourceMaterial> {
  // 预览不下载备用法线和参考图。
  const defaultMaterial = isDefaultMaterialSource(asset, size, preview);
  const manifest: TextureSourceManifest =
    providedManifest ??
    (defaultMaterial
      ? defaultMaterialManifest(globalThis.location.origin, preview, size)
      : await (
          await fetchMaterialFile(
            new URL(
              `manifest/${asset}?size=${size <= 1024 ? 1024 : 2048}&format=author-defaults-v3`,
              root
            ).href
          )
        ).json());
  if (manifest.kind !== 'images' && manifest.kind !== 'archive')
    throw new Error('Invalid material source manifest.');
  const sourceId = asset.replace(/^external-/, '').split('/')[0];
  // 生成时只向素材服务取图，作者数值由本站的材质表提供。
  const settings = cachedAuthorSettings(sourceId);
  const files: Record<string, Uint8Array> = {};
  const images: Partial<Record<keyof TextureSurfacePixels, Blob>> = {};
  const maps: MaterialMapPreview[] = [];
  const channelDimensions: TextureChannelDimensions = {};
  let smoothness: { image: Blob; width: number; height: number } | undefined;
  let packedSurface:
    | { name: string; image: Blob; width: number; height: number }
    | undefined;
  let bumpSurface: { image: Blob; width: number; height: number } | undefined;
  let directXNormal: string | undefined;
  const packedChannels = new Set<'roughness' | 'metalness' | 'occlusion'>();
  const sourceImages: {
    name: string;
    bytes: Uint8Array;
    reference?: boolean;
  }[] = [];
  function addImage(
    filename: string,
    bytes: Uint8Array,
    dimensions?: { width: number; height: number }
  ) {
    const reference = !dimensions;
    const name = safeImageName(filename);
    if (files[name]) throw new Error(`Duplicate material image: ${name}`);
    files[name] = bytes;
    const image = new Blob([new Uint8Array(bytes)]);
    const identified = identifyMaterialMap(name);
    if (
      dimensions &&
      !packedSurface &&
      /_(?:me)?arm(?:_\d+k)?\.[^.]+$/i.test(name)
    )
      packedSurface = { name, image, ...dimensions };
    if (dimensions && !bumpSurface && identified.label === 'Bump')
      bumpSurface = { image, ...dimensions };
    const role = reference ? undefined : authorMapRole(asset, name);
    let channel = reference ? undefined : (role ?? identified.channel);
    const directX = !reference && identified.label === 'Normal · DirectX';
    // 只有 DirectX 法线的材质也要有法线；OpenGL 法线到场后接管占位。
    if (directX && !images.normal) channel = 'normal';
    const preferOpenGL =
      !reference && identified.channel === 'normal' && directXNormal;
    if (preferOpenGL) directXNormal = undefined;
    if (channel === 'normal' && directX) directXNormal = name;
    const label = reference
      ? 'Reference image'
      : role === 'opacity'
        ? 'Opacity'
        : role === 'scattering'
          ? 'Scattering'
          : role === 'specularLevel'
            ? 'Specular IOR level'
            : role === 'roughness'
              ? 'Roughness'
              : identified.label;
    const primary =
      channel && (!images[channel] || role === 'roughness' || preferOpenGL)
        ? channel
        : undefined;
    if (primary) {
      if (images[primary]) {
        const previous = maps.find((map) => map.channel === primary)!;
        previous.id = `original:${previous.filename}`;
        previous.channel = undefined;
      }
      images[primary] = image;
      channelDimensions[primary] = dimensions;
    }
    if (dimensions && /smooth|gloss/i.test(name) && !smoothness)
      smoothness = { image, ...dimensions };
    maps.push({
      id: primary ?? `original:${name}`,
      label,
      filename: name,
      channel: primary,
      ...(dimensions && { dimensions }),
      image,
    });
  }
  if (manifest.kind === 'archive') {
    const [progress] = materialProgress(1, report);
    const archive = manifest.directUrl?.startsWith(
      'https://acg-download.struffelproductions.com/file/ambientCG-Web/download/'
    )
      ? await downloadMaterialFile(manifest.directUrl, progress, true).catch(
          () => downloadMaterialFile(manifest.url, progress)
        )
      : await downloadMaterialFile(manifest.url, progress);
    const extracted = unzipSync(archive, {
      filter: ({ name }) =>
        !name.startsWith('__MACOSX/') &&
        (!manifest.pathPrefix || name.startsWith(manifest.pathPrefix)) &&
        sourceImageFilename(name),
    });
    const referenceName = asset
      .replace(/^external-/, '')
      .split('/')[0]
      .toLowerCase();
    for (const [name, bytes] of Object.entries(extracted)) {
      const reference =
        safeImageName(name)
          .toLowerCase()
          .replace(/\.[^.]+$/, '') === referenceName;
      sourceImages.push({
        name: renameCgbookcaseNormalMap(asset, name),
        bytes,
        reference,
      });
    }
  } else {
    if (!manifest.files?.length)
      throw new Error(`Material ${asset} has no complete source-file list.`);
    sourceImages.push(...(await readSourceFiles(manifest.files, 5, report)));
  }
  for (const source of sourceImages) {
    const filename = safeImageName(source.name);
    if (
      source.reference ||
      (defaultMaterial && filename === 'WoodFloor051.png') ||
      identifyMaterialMap(filename).label === 'Reference image'
    ) {
      addImage(filename, source.bytes);
      continue;
    }
    addImage(
      filename,
      source.bytes,
      await materialImageDimensions(source.bytes)
    );
  }
  const colorDimensions = channelDimensions.color;
  if (!colorDimensions || !images.color)
    throw new Error(`Material ${asset} is missing its color image.`);
  const pixels = {} as SourceMaterial['pixels'];
  const pixelated =
    asset.startsWith('Voxel') || asset.startsWith('external-vx_');
  if (!images.roughness && smoothness) {
    images.roughness = smoothness.image;
    channelDimensions.roughness = {
      width: smoothness.width,
      height: smoothness.height,
    };
  }
  if (packedSurface) {
    // ARM/Mearm 打包约定：R=遮蔽、G=粗糙度、B=金属度；渲染端各贴图读对应通道。
    const packed = packedSurface;
    const packedMap = maps.find(
      (map) => !map.channel && map.filename === packed.name
    );
    const packedLabel = {
      roughness: 'Roughness',
      metalness: 'Metalness',
      occlusion: 'Ambient occlusion',
    };
    for (const channel of ['roughness', 'metalness', 'occlusion'] as const) {
      if (images[channel]) continue;
      images[channel] = packed.image;
      channelDimensions[channel] = {
        width: packed.width,
        height: packed.height,
      };
      packedChannels.add(channel);
      if (packedMap && !packedMap.channel) {
        packedMap.id = channel;
        packedMap.channel = channel;
        packedMap.label = packedLabel[channel];
      } else {
        maps.push({
          id: channel,
          label: packedLabel[channel],
          filename: packed.name,
          channel,
          dimensions: { width: packed.width, height: packed.height },
          image: packed.image,
        });
      }
    }
  }
  for (const channel of [
    ...textureChannels,
    'occlusion',
    'opacity',
    'emission',
    'specular',
    'specularLevel',
    'anisotropyRotation',
    'anisotropyStrength',
    'translucency',
    'scattering',
    'hardcodedMetal',
  ] as const) {
    const image = images[channel];
    const dimensions = channelDimensions[channel];
    if (image && dimensions)
      pixels[channel] = await sampleMaterialImage(
        image,
        dimensions.width,
        pixelated,
        channel === 'roughness' && image === smoothness?.image,
        channel !== 'color' && channel !== 'emission' && channel !== 'specular',
        dimensions.height
      );
  }
  // ARM 拆包：把各自通道复制到 RGB，导出和缩略图无需关心打包格式。
  const packedComponent = { roughness: 1, metalness: 2, occlusion: 0 } as const;
  for (const channel of packedChannels) {
    const rgba = pixels[channel]!;
    const component = packedComponent[channel];
    for (let offset = 0; offset < rgba.length; offset += 4) {
      const value = rgba[offset + component];
      rgba[offset] = rgba[offset + 1] = rgba[offset + 2] = value;
    }
  }
  if (
    pixels.normal &&
    maps.some(
      (map) => map.channel === 'normal' && map.label.includes('DirectX')
    )
  )
    // DirectX 法线绿通道与 OpenGL 相反，这里统一翻成 OpenGL。
    for (let offset = 1; offset < pixels.normal.length; offset += 4)
      pixels.normal[offset] = 255 - pixels.normal[offset];
  // bump 兼做高度：既补法线细节，也在缺高度图的材质上提供立体位移。
  if (
    bumpSurface &&
    (!images.normal || !maps.some((m) => m.channel === 'height'))
  ) {
    const bumpPixels = await sampleMaterialImage(
      bumpSurface.image,
      bumpSurface.width,
      pixelated,
      false,
      true,
      bumpSurface.height
    );
    if (!images.normal) {
      pixels.normal = bumpToNormalPixels(
        bumpPixels,
        bumpSurface.width,
        bumpSurface.height
      );
      channelDimensions.normal = {
        width: bumpSurface.width,
        height: bumpSurface.height,
      };
    }
    if (!maps.some((m) => m.channel === 'height')) {
      pixels.height = bumpPixels;
      channelDimensions.height = {
        width: bumpSurface.width,
        height: bumpSurface.height,
      };
    }
  }
  const heightFile = maps.find((map) => map.channel === 'height');
  const precisionHeight =
    heightFile && channelDimensions.height
      ? readHeightPng(
          files[heightFile.filename],
          channelDimensions.height.width,
          channelDimensions.height.height
        )
      : undefined;
  const scatteringSettings = authorScatteringSettings(asset);
  return {
    size: colorDimensions.width,
    pixels,
    files,
    maps,
    height: colorDimensions.height,
    channelDimensions,
    precisionHeight,
    authorSettings: scatteringSettings
      ? { ...settings, ...scatteringSettings }
      : settings,
  };
}
