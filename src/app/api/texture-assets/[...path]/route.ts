import { publicTextureAssetKey } from '@/lib/textures/public-texture-assets';
import { textureR2Storage } from '@/lib/textures/texture-r2-storage';

export const maxDuration = 120;

export async function GET(
  _request: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  const key = publicTextureAssetKey(path.join('/'));
  if (!key)
    return Response.json({ error: 'Asset not found.' }, { status: 404 });
  const source = await textureR2Storage().getObjectResponse(key);
  if (!source?.ok)
    return Response.json({ error: 'Asset unavailable.' }, { status: 502 });
  const headers = new Headers({
    'Content-Type': key.endsWith('.png')
      ? 'image/png'
      : key.endsWith('.glb')
        ? 'model/gltf-binary'
        : 'application/octet-stream',
    'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
  });
  // Node 的 fetch 已解开上游 gzip；重新流式压缩，避免转发错误的编码或长度。
  if (key.endsWith('.bin') && source.body) {
    headers.set('Content-Encoding', 'gzip');
    return new Response(
      source.body.pipeThrough(new CompressionStream('gzip')),
      { headers }
    );
  }
  return new Response(source.body, { headers });
}
