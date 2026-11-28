import { S3mini } from 's3mini';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function GET() {
  const endpoint = process.env.TEXTURE_R2_ENDPOINT;
  const bucket = process.env.TEXTURE_R2_BUCKET;
  const accessKeyId = process.env.TEXTURE_R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.TEXTURE_R2_SECRET_ACCESS_KEY;
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey)
    return Response.json(
      { error: 'Default material storage is not configured.' },
      { status: 503 }
    );

  const storage = new S3mini({
    endpoint: `${endpoint.replace(/\/$/, '')}/${bucket}`,
    region: 'auto',
    accessKeyId,
    secretAccessKey,
  });
  const source = await storage.getObjectResponse(
    'default/WoodFloor051_2K-PNG-4f6b8aeb.zip'
  );
  if (!source?.ok)
    return Response.json(
      { error: 'Unable to read the default material.' },
      { status: 502 }
    );

  // 原样转发 R2 文件流，不在网站部署包中保存材质文件。
  const headers = new Headers({
    'Content-Type': 'application/zip',
    'Cache-Control': 'public, max-age=3600',
    'X-Content-Type-Options': 'nosniff',
  });
  for (const name of ['Content-Length', 'ETag']) {
    const value = source.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(source.body, { headers });
}
