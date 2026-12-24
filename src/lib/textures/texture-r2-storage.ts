import 'server-only';
import { S3mini } from 's3mini';

export function textureR2Config() {
  const bucket = process.env.TEXTURE_R2_BUCKET;
  const endpoint = process.env.TEXTURE_R2_ENDPOINT;
  const accessKeyId = process.env.TEXTURE_R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.TEXTURE_R2_SECRET_ACCESS_KEY;
  if (!bucket || !endpoint || !accessKeyId || !secretAccessKey)
    throw new Error('未配置材质存储 TEXTURE_R2_BUCKET 及 R2 密钥');
  return {
    endpoint: `${endpoint.replace(/\/$/, '')}/${bucket}`,
    accessKeyId,
    secretAccessKey,
    region: 'auto',
  };
}

export function textureR2Storage({
  signal,
  timeout = 90000,
}: {
  signal?: AbortSignal;
  timeout?: number;
} = {}) {
  return new S3mini({
    ...textureR2Config(),
    requestAbortTimeout: timeout,
    ...(signal && {
      fetch: (url: RequestInfo | URL, options?: RequestInit) =>
        fetch(url, {
          ...options,
          signal: AbortSignal.any([
            signal,
            ...(options?.signal ? [options.signal] : []),
          ]),
        }),
    }),
  });
}
