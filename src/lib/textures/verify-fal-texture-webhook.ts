import 'server-only';
import { createHash, createPublicKey, verify } from 'node:crypto';
import { z } from 'zod';

const keysSchema = z.object({ keys: z.array(z.object({ x: z.string() })) });
let cachedKeys: { expiresAt: number; keys: { x: string }[] } | undefined;

export async function verifyFalTextureWebhook(headers: Headers, body: string) {
  const requestId = headers.get('x-fal-webhook-request-id');
  const userId = headers.get('x-fal-webhook-user-id');
  const timestamp = headers.get('x-fal-webhook-timestamp');
  const signature = headers.get('x-fal-webhook-signature');
  if (
    !requestId ||
    !userId ||
    !timestamp ||
    !signature ||
    !/^\d+$/.test(timestamp) ||
    !/^[a-f0-9]{128}$/i.test(signature) ||
    Math.abs(Date.now() / 1000 - Number(timestamp)) > 300
  )
    return false;
  if (!cachedKeys || cachedKeys.expiresAt <= Date.now()) {
    const response = await fetch('https://rest.fal.ai/.well-known/jwks.json', {
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok)
      throw new Error(`读取生成平台验签公钥失败：${response.status}`);
    cachedKeys = {
      keys: keysSchema.parse(await response.json()).keys,
      expiresAt: Date.now() + 5 * 60 * 1000,
    };
  }
  const message = Buffer.from(
    [
      requestId,
      userId,
      timestamp,
      createHash('sha256').update(body).digest('hex'),
    ].join('\n')
  );
  return cachedKeys.keys.some(({ x }) =>
    verify(
      null,
      message,
      createPublicKey({
        key: { kty: 'OKP', crv: 'Ed25519', x },
        format: 'jwk',
      }),
      Buffer.from(signature, 'hex')
    )
  );
}
