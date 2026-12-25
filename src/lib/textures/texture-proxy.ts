import {
  resolveTextureSourceManifest,
  textureSourceThumbnail,
  type TextureSourceManifest,
} from './texture-source-manifest';
import type { TextureChannel } from './material-presets';
import type { SourceMaterialFile } from './source-material-maps';
import { publicTextureImage } from './public-texture-url';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  'Access-Control-Expose-Headers':
    'Content-Type, Content-Length, X-Texture-Bytes',
};
const publicCache = 'public, max-age=3600, s-maxage=3600';
// Only expose public ambientCG archives. Keep the proxy URL for other
// providers and for browsers that cannot reach the download host.
async function ambientDownload(url: string) {
  if (!url.startsWith('https://ambientcg.com/get?file=')) return;
  try {
    const response = await fetch(url, {
      method: 'HEAD',
      redirect: 'manual',
      signal: AbortSignal.timeout(3000),
    });
    const location = response.headers.get('location');
    if (!location || response.status < 300 || response.status >= 400) return;
    const target = new URL(location);
    const filename = new URL(url).searchParams.get('file');
    if (
      target.origin === 'https://acg-download.struffelproductions.com' &&
      !target.username &&
      !target.password &&
      !target.search &&
      !target.hash &&
      target.pathname.startsWith('/file/ambientCG-Web/download/') &&
      filename?.endsWith('.zip') &&
      target.pathname.endsWith('/' + filename)
    )
      return target.href;
  } catch {
    // The existing download route still works if the redirect is unavailable.
  }
}

export async function serveTextureRequest(request: Request, path: string[]) {
  if (request.method === 'OPTIONS')
    return new Response(null, { status: 204, headers: corsHeaders });
  if (request.method !== 'GET' && request.method !== 'HEAD')
    return Response.json(
      { error: 'Only read requests are supported.' },
      { status: 405, headers: corsHeaders }
    );
  const [operation, ...parts] = path;
  const asset = parts.join('/');
  const sizeValue = new URL(request.url).searchParams.get('size') ?? '1024';
  if (!['1024', '2048'].includes(sizeValue))
    return Response.json(
      { error: `Unsupported texture resolution: ${sizeValue}.` },
      { status: 400, headers: corsHeaders }
    );
  const size = Number(sizeValue) as 1024 | 2048;
  try {
    const manifest: TextureSourceManifest =
      operation === 'thumbnail'
        ? { kind: 'images' as const, channels: {} }
        : await resolveTextureSourceManifest(asset, size);
    const base = new URL(request.url);
    base.pathname = base.pathname.slice(
      0,
      base.pathname.indexOf(`/${operation}/`) + 1
    );
    base.search = '';
    const address = (name: string) =>
      new URL(`${name}/${asset}?size=${size}&format=original-v2`, base).href;
    if (operation === 'manifest')
      return Response.json(
        manifest.kind === 'archive'
          ? {
              ...manifest,
              directUrl:
                new URL(request.url).searchParams.get('format') ===
                'author-defaults-v3'
                  ? await ambientDownload(manifest.url)
                  : undefined,
              url: address('archive'),
              ...(manifest.settingsFile && {
                settingsFile: {
                  ...manifest.settingsFile,
                  url: address('settings'),
                },
              }),
            }
          : {
              kind: 'images',
              channels: Object.fromEntries(
                Object.entries(manifest.channels).map(([channel, image]) => [
                  channel,
                  { ...image, url: address(channel) },
                ])
              ),
              files: manifest.files?.map(
                (file, index) =>
                  ({
                    name: file.name,
                    directUrl: publicTextureImage(file.url),
                    url: address(`file-${index}`),
                  }) satisfies SourceMaterialFile
              ),
              ...(manifest.authorSettings && {
                authorSettings: manifest.authorSettings,
              }),
              ...(manifest.settingsFile && {
                settingsFile: {
                  ...manifest.settingsFile,
                  url: address('settings'),
                },
              }),
            },
        { headers: { ...corsHeaders, 'Cache-Control': publicCache } }
      );
    const image =
      manifest.kind === 'images'
        ? manifest.channels[operation as TextureChannel]
        : undefined;
    const url =
      operation === 'thumbnail'
        ? textureSourceThumbnail(asset)
        : operation === 'settings' && 'settingsFile' in manifest
          ? manifest.settingsFile?.url
          : operation === 'archive' && manifest.kind === 'archive'
            ? manifest.url
            : /^file-\d+$/.test(operation) && manifest.kind === 'images'
              ? manifest.files?.[Number(operation.slice(5))]?.url
              : image?.url;
    if (!url)
      return Response.json(
        { error: `Material ${asset} does not contain a ${operation} file.` },
        { status: 404, headers: corsHeaders }
      );
    const upstream = await fetch(url, {
      // 与浏览器取图的 90 秒上限一致，避免原站大图在 45 秒被提前截断。
      signal: AbortSignal.timeout(90000),
      headers: manifest.kind === 'archive' ? manifest.fetchHeaders : undefined,
    });
    if (!upstream.ok) {
      await upstream.body?.cancel();
      console.error('Material source request failed.', {
        asset,
        operation,
        status: upstream.status,
      });
      return Response.json(
        {
          error: 'Unable to load this material right now. Please try again.',
        },
        { status: 502, headers: corsHeaders }
      );
    }
    const contentType =
      upstream.headers.get('content-type') ?? 'application/octet-stream';
    if (/text\/html/.test(contentType)) {
      await upstream.body?.cancel();
      console.error('Material source returned HTML instead of a file.', {
        asset,
        operation,
      });
      return Response.json(
        {
          error: 'Unable to load this material right now. Please try again.',
        },
        { status: 502, headers: corsHeaders }
      );
    }
    // Streaming platforms may drop Content-Length. Keep the original byte count
    // separately, except when fetch decodes a compressed response.
    const length =
      !upstream.headers.has('content-encoding') &&
      upstream.headers.get('content-length');
    return new Response(request.method === 'HEAD' ? null : upstream.body, {
      headers: {
        ...corsHeaders,
        'Content-Type': contentType,
        ...(length && { 'X-Texture-Bytes': length }),
        'Cache-Control': publicCache,
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('Material source resolution failed.', {
      asset,
      operation,
      error,
    });
    return Response.json(
      {
        error: 'Unable to load this material right now. Please try again.',
      },
      { status: 502, headers: corsHeaders }
    );
  }
}
