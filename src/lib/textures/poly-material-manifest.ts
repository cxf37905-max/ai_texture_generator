import { sourceFileManifest } from './source-file-manifest';
import type { SourceMaterialFile } from './source-material-maps';
import { sourceImageFilename } from './source-material-maps';
import { cachedAuthorSettings } from './cached-author-settings';

type PolyFiles = Record<
  string,
  Record<string, Record<string, { url: string }>>
>;

export async function polyMaterialManifest(asset: string, size: 1024 | 2048) {
  const response = await fetch(
    `https://api.polyhaven.com/files/${encodeURIComponent(asset)}`,
    {
      signal: AbortSignal.timeout(45000),
    }
  );
  if (!response.ok)
    throw new Error(
      `Unable to read the file list for material ${asset} (${response.status}).`
    );
  const catalog: PolyFiles = await response.json();
  const resolution = size === 2048 ? '2k' : '1k';
  const files: SourceMaterialFile[] = [];
  for (const versions of Object.values(catalog)) {
    const formats = versions[resolution];
    if (!formats) continue;
    const image = ['png', 'jpg', 'exr', 'tif', 'tiff']
      .map((format) => formats[format])
      .find((file) => file?.url);
    if (!image) continue;
    const url = new URL(image.url);
    if (
      url.protocol !== 'https:' ||
      !['dl.polyhaven.org', 'cdn.polyhaven.com'].includes(url.hostname)
    )
      throw new Error(`Material ${asset} lists an unsupported download host.`);
    const name = url.pathname.split('/').at(-1)!;
    if (sourceImageFilename(name)) files.push({ name, url: url.href });
  }
  const manifest = sourceFileManifest(`ph_${asset}`, files);
  const authorSettings = cachedAuthorSettings(`ph_${asset}`);
  if (authorSettings) return { ...manifest, authorSettings };
  const project = catalog.blend?.[resolution]?.blend;
  if (!project?.url) return manifest;
  const projectUrl = new URL(project.url);
  if (
    projectUrl.protocol !== 'https:' ||
    !['dl.polyhaven.org', 'cdn.polyhaven.com'].includes(projectUrl.hostname)
  )
    throw new Error(`Material ${asset} lists an unsupported project host.`);
  return {
    ...manifest,
    settingsFile: {
      name: projectUrl.pathname.split('/').at(-1)!,
      url: projectUrl.href,
      format: 'blend' as const,
    },
  };
}
