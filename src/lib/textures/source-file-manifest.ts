import type { SourceMaterialFile } from './source-material-maps';
import {
  identifyMaterialMap,
  sourceImageFilename,
} from './source-material-maps';
import type { TextureSourceManifest } from './texture-source-manifest';

export function sourceFileManifest(
  asset: string,
  files: SourceMaterialFile[]
): TextureSourceManifest {
  if (!files.length)
    throw new Error(`Material ${asset} has no source image list.`);
  const channels: Extract<
    TextureSourceManifest,
    { kind: 'images' }
  >['channels'] = {};
  const names = new Set<string>();
  for (const file of files) {
    if (!sourceImageFilename(file.name) || names.has(file.name))
      throw new Error(
        `Invalid or duplicate source image for ${asset}: ${file.name}.`
      );
    names.add(file.name);
    if (new URL(file.url).protocol !== 'https:')
      throw new Error(`Material ${asset} has an unsupported source protocol.`);
    const { channel } = identifyMaterialMap(file.name);
    if (
      channel &&
      [
        'color',
        'normal',
        'height',
        'roughness',
        'metalness',
        'occlusion',
      ].includes(channel)
    ) {
      const key = channel as keyof typeof channels;
      channels[key] ??= { url: file.url };
    }
    if (/smooth|gloss/i.test(file.name) && !channels.roughness)
      channels.roughness = { url: file.url, encoding: 'smoothness' };
  }
  if (!channels.color)
    throw new Error(`Material ${asset} is missing its color source image.`);
  return { kind: 'images', channels, files };
}
