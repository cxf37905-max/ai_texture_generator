import { generateKeyPairSync, createHash, sign } from 'node:crypto';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
let verifier: typeof import('@/lib/textures/verify-fal-texture-webhook');
const pair = generateKeyPairSync('ed25519');
const body = JSON.stringify({ request_id: 'request', status: 'OK' });
const fetchMock = vi.fn();
function headers(timestamp = String(Math.floor(Date.now() / 1000))) {
  const message = [
    'request',
    'fal-account',
    timestamp,
    createHash('sha256').update(body).digest('hex'),
  ].join('\n');
  return new Headers({
    'x-fal-webhook-request-id': 'request',
    'x-fal-webhook-user-id': 'fal-account',
    'x-fal-webhook-timestamp': timestamp,
    'x-fal-webhook-signature': sign(
      null,
      Buffer.from(message),
      pair.privateKey
    ).toString('hex'),
  });
}
beforeEach(async () => {
  vi.resetModules();
  vi.stubGlobal('fetch', fetchMock);
  fetchMock
    .mockReset()
    .mockResolvedValue(
      Response.json({ keys: [pair.publicKey.export({ format: 'jwk' })] })
    );
  verifier = await import('@/lib/textures/verify-fal-texture-webhook');
});
afterEach(() => vi.unstubAllGlobals());
it('只接收平台有效签名，内容被修改不能通过', async () => {
  expect(await verifier.verifyFalTextureWebhook(headers(), body)).toBe(true);
  expect(await verifier.verifyFalTextureWebhook(headers(), body + ' ')).toBe(
    false
  );
  expect(fetchMock).toHaveBeenCalledWith(
    'https://rest.fal.ai/.well-known/jwks.json',
    expect.any(Object)
  );
});
it('缺少签名或回调时间不符，不能触发任何任务写入', async () => {
  expect(await verifier.verifyFalTextureWebhook(new Headers(), body)).toBe(
    false
  );
  expect(
    await verifier.verifyFalTextureWebhook(
      headers(String(Math.floor(Date.now() / 1000) - 600)),
      body
    )
  ).toBe(false);
  expect(fetchMock).not.toHaveBeenCalled();
});
