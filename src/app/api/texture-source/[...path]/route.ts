import { serveTextureRequest } from '@/lib/textures/texture-proxy';

export const runtime = 'nodejs';
export const maxDuration = 120;

export async function GET(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> }
) {
  return serveTextureRequest(request, (await params).path);
}

export const OPTIONS = GET;
