import sharetexturesOrigins from './catalog/sharetextures-origins.json';

// sharetextures.com 全站 CC0。贴图只有打包 zip（官方 CDN 直链），
// 没有单张散图 URL，走 archive 模式：前端下载 zip 后浏览器端解包，
// zip 内文件名 {zipBase}_{channel}-{res}K.png 可被通用通道识别直接解析。
// （zipBase 指直链路径里的文件名段，与 slug 不一定一致，见 zipPath。）
interface StMaterial {
  slug: string;
  name: string;
  /** 详情页实抓的 zip 直链路径前缀（Share-Textures/... 或 ST-Premium/...），
   *  站方命名不规则且分两种路径，不能从 slug 推导 */
  zipPath: string | null;
  /** 详情页列出的可用分辨率档位（降序），实际可用性由探测脚本核验 */
  resolutions: number[];
  preview: string | null;
  thumb: string | null;
  channels: string[];
  category: string | null;
  /** verify-sharetextures-zips.mjs HEAD 核验出的最高可用分辨率；0 = 无可用打包 */
  resolution: number;
}

const materials = sharetexturesOrigins.materials as StMaterial[];
// slug 一半带连字符一半带下划线，而资产名不允许连字符；
// 统一按 - → _ 正向归一做键（external-st_anigre_1 / external-st_abstract_wall_5），
// 查表只做正向转换，避免反向替换破坏本就带下划线的 slug。
const stIndex = new Map(
  materials.map((material) => [material.slug.replaceAll('-', '_'), material])
);

export function sharetexturesMaterial(asset: string) {
  const material = stIndex.get(asset.slice('st_'.length));
  if (!material) throw new Error(`Unknown sharetextures material: ${asset}.`);
  return material;
}

export function sharetexturesArchiveManifest(
  asset: string,
  size: 1024 | 2048 = 2048
) {
  const origin = sharetexturesMaterial(asset);
  if (!origin.resolution || !origin.zipPath)
    throw new Error(`sharetextures material ${asset} has no verified archive.`);
  const resolutions = origin.resolutions
    .filter((resolution) => resolution <= origin.resolution)
    .sort((a, b) => a - b);
  const resolution =
    resolutions.findLast((resolution) => resolution <= size / 1024) ??
    resolutions[0] ??
    origin.resolution;
  return {
    kind: 'archive' as const,
    url: `https://files.sharetextures.com/file/${origin.zipPath}-${resolution}K.zip`,
    fetchHeaders: {
      'User-Agent': 'AiTextureGenerator/1.0 (CC0 material browser)',
      Referer: 'https://www.sharetextures.com/',
    },
  };
}

export function sharetexturesThumbnail(asset: string) {
  const origin = stIndex.get(asset.slice('st_'.length));
  // 站方缩略图是 -min.webp 变体，缺失时退回原图。
  const key = origin?.thumb ?? origin?.preview;
  return key ? `https://images.sharetextures.com/${key}` : undefined;
}

export function sharetexturesDetailUrl(asset: string) {
  const origin = sharetexturesMaterial(asset);
  // 详情页路径用 API 原样 slug（下划线 slug 不转连字符）。
  return `https://www.sharetextures.com/textures/${origin.category ?? 'textures'}/${origin.slug}`;
}
