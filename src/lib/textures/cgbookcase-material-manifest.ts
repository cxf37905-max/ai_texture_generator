import cgbookcaseOrigins from './catalog/cgbookcase-origins.json';

// cgbookcase.com 全站 CC0。贴图只有打包 zip（官方 CDN 直链、无签名校验），
// 没有单张散图 URL，因此走 archive 模式：前端下载 zip 后浏览器端解包。
interface CgMaterial {
  slug: string;
  name: string;
  baseName: string;
  zipSuffix: string;
  /** verify-cgbookcase-zips.mjs 探测出的实际可用打包文件名（最高可用分辨率） */
  zipName?: string;
  /** 已核验存在的原站 1K、2K 包，避免预览下载最高档大包。 */
  previewArchives?: Record<string, string>;
  maxResolution: number;
  render: string | null;
  files: string[];
}

const materials = cgbookcaseOrigins.materials as CgMaterial[];

const cgIndex = new Map(materials.map((material) => [material.slug, material]));

const zipVolume = 'https://cgbookcase-volume.b-cdn.net/t/';
const thumbVolume = 'https://cgbookcase.b-cdn.net/textures/thumbnails/';

// 站方缩略图规律（2026-11 全量核验）：这 18 款连 BaseColor 缩略图都 404，
// 站上自己的详情页引用的也是坏图。
const thumbMissingSlugs = new Set([
  'green-leaf-01',
  'oak-leaf-01',
  'oak-leaf-02',
  'oak-leaf-03',
  'oak-leaf-04',
  'oak-leaf-05',
  'oak-leaf-06',
  'redcurrant-leaf-01',
  'redcurrant-leaf-02',
  'redcurrant-leaf-03',
  'tomato-leaf-01',
  'tomato-leaf-02',
  'tulle-01-large',
  'tulle-01-small',
  'walnut-leaf-01',
  'walnut-leaf-02',
  'walnut-leaf-03',
  'walnut-leaf-04',
]);

export function cgbookcaseSlug(asset: string) {
  // catalog 条目里 slug 的连字符转成了下划线（external-cg_red_rock_05），
  // 因为来源资产名不允许连字符；这里换回来查清单。
  const slug = asset.slice('cg_'.length).replaceAll('_', '-');
  if (!cgIndex.has(slug))
    throw new Error(`Unknown cgbookcase material: ${asset}.`);
  return slug;
}

export function cgbookcaseArchiveManifest(
  asset: string,
  size: 1024 | 2048 = 2048
) {
  const origin = cgIndex.get(cgbookcaseSlug(asset))!;
  if (!origin.zipName)
    throw new Error(`cgbookcase material ${asset} has no verified archive.`);
  const resolution = [2, 1].find(
    (resolution) =>
      resolution <= size / 1024 && origin.previewArchives?.[resolution]
  );
  const filename = resolution
    ? origin.previewArchives![resolution]
    : (origin.previewArchives?.[1] ?? origin.previewArchives?.[2]);
  if (!filename)
    throw new Error(
      `cgbookcase material ${asset} has no verified preview archive.`
    );
  return {
    kind: 'archive' as const,
    url: `${zipVolume}${filename}`,
    // Bunny CDN 拒绝无 User-Agent 的请求，代理必须带 UA 和 Referer。
    fetchHeaders: {
      'User-Agent': 'AiTextureGenerator/1.0 (CC0 material browser)',
      Referer: 'https://www.cgbookcase.com/',
    },
  };
}

export function cgbookcaseRenderThumbnail(asset: string) {
  const origin = cgIndex.get(cgbookcaseSlug(asset));
  if (!origin || thumbMissingSlugs.has(origin.slug)) return undefined;
  // 优先站方渲染图；没有渲染图的款用 BaseColor 缩略图代替。
  return (
    origin.render ??
    `${thumbVolume}${origin.baseName}_1K/${origin.baseName}_1K_BaseColor.png`
  );
}

export function renameCgbookcaseNormalMap(asset: string, filename: string) {
  if (!asset.startsWith('external-cg_')) return filename;
  // cgbookcase 的法线统一是 DirectX，但文件名不带 dx 标记；
  // 重命名让通用通道识别按 DirectX 处理并自动翻成 OpenGL。
  return filename.replace(/_Normal\.(\w+)$/i, '_NormalDX.$1');
}
