const textureAssetBase = '/api/texture-assets';

export function textureThumbnailPath(asset: string) {
  const root =
    process.env.NEXT_PUBLIC_TEXTURE_SOURCE_URL?.trim().replace(/\/+$/, '') ||
    '/api/texture-source';
  return `${root}/thumbnail/${asset}`;
}

export function textureSourceRoot(origin: string) {
  const root = process.env.NEXT_PUBLIC_TEXTURE_SOURCE_URL?.trim().replace(
    /\/+$/,
    ''
  );
  return root ? `${root}/` : new URL('/api/texture-source/', origin).href;
}

export function textureAssetRoot(origin: string) {
  return new URL(`${textureAssetBase}/`, origin).href;
}

// 地形地面块等本地展示模型所在目录，GLB 命名约定见 open-preview-model.ts。
export function cubeModelRoot(origin: string) {
  return new URL('/models/', origin).href;
}

export function environmentHdrUrl(origin: string) {
  const configured = process.env.NEXT_PUBLIC_ENVIRONMENT_HDR_URL?.trim();
  return configured
    ? new URL(configured, origin).href
    : new URL('/environments/studio-4k.hdr', origin).href;
}
