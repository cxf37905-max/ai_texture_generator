interface ArchiveDownload {
  fileName: string;
}

import { ambientWebsiteSettings } from './website-preview-settings';
import { cachedAuthorSettings } from './cached-author-settings';

interface AmbientAsset {
  assetId: string;
  previewLinks?: { url: string }[];
  downloadFolders?: Record<
    string,
    {
      downloadFiletypeCategories?: Record<
        string,
        { downloads?: ArchiveDownload[] }
      >;
    }
  >;
}

export async function ambientMaterialManifest(
  asset: string,
  size: 1024 | 2048
) {
  const response = await fetch(
    `https://ambientcg.com/api/v2/full_json?id=${encodeURIComponent(asset)}&include=downloadData`,
    { signal: AbortSignal.timeout(45000) }
  );
  if (!response.ok)
    throw new Error(
      `Unable to read the file list for material ${asset} (${response.status}).`
    );
  const catalog: { foundAssets?: AmbientAsset[] } = await response.json();
  const material = catalog.foundAssets?.find(
    (entry) => entry.assetId === asset
  );
  if (!material) throw new Error(`The material source does not list ${asset}.`);
  const files = Object.values(material.downloadFolders ?? {}).flatMap(
    (folder) =>
      Object.values(folder.downloadFiletypeCategories ?? {}).flatMap(
        (category) => category.downloads ?? []
      )
  );
  const resolution = size === 2048 ? '2K' : '1K';
  const archive = ['PNG', 'JPG']
    .map((format) =>
      files.find(
        (file) => file.fileName === `${asset}_${resolution}-${format}.zip`
      )
    )
    .find((file) => file !== undefined);
  if (!archive)
    throw new Error(`Material ${asset} has no ${resolution} texture archive.`);
  let authorSettings = cachedAuthorSettings(asset);
  try {
    authorSettings ??= await ambientWebsiteSettings(material.previewLinks);
  } catch (error) {
    console.error('Author website material settings are unavailable.', {
      asset,
      error,
    });
  }
  return {
    kind: 'archive' as const,
    url: `https://ambientcg.com/get?file=${encodeURIComponent(archive.fileName)}`,
    ...(authorSettings && { authorSettings }),
  };
}

export async function ambientMaterialArchive(asset: string, size: 1024 | 2048) {
  return (await ambientMaterialManifest(asset, size)).url;
}
