import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { parseAiTextureMaps } from '@/lib/textures/ai-texture-result';
import { writePngRaster } from '@/lib/textures/png-raster';

const storage = vi.hoisted(() => ({
  putObject: vi.fn(),
  getObjectResponse: vi.fn(),
}));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/textures/texture-r2-storage', () => ({
  textureR2Storage: () => storage,
}));
import {
  archiveAiTextureMaps,
  readStoredAiTexture,
} from '@/lib/textures/ai-texture-storage';

const id = '0b193cf2-d709-4302-ae91-b4c4c09f27ef';
beforeEach(() => vi.clearAllMocks());
afterEach(() => vi.unstubAllGlobals());

it('保存全部七张返回图片，原图字节不变，只为颜色图另做缩略图', async () => {
  const png = writePngRaster({
    width: 1,
    height: 1,
    channels: 4,
    bitDepth: 8,
    colorType: 6,
    pixels: new Uint8Array([128, 128, 128, 255]),
    chunks: [],
  });
  const maps = parseAiTextureMaps({
    images: [
      { url: 'https://fal.media/original.png' },
      ...[
        'basecolor',
        'normal',
        'roughness',
        'height',
        'metalness',
        'occlusion',
      ].map((map_type) => ({
        map_type,
        url: `https://fal.media/${map_type}.png`,
      })),
    ],
  });
  const fetchImage = vi.fn(async () => new Response(new Uint8Array(png)));
  vi.stubGlobal('fetch', fetchImage);
  storage.putObject.mockResolvedValue({ ok: true });
  const stored = await archiveAiTextureMaps(id, maps);
  expect(Object.keys(stored)).toHaveLength(7);
  expect(fetchImage).toHaveBeenCalledTimes(7);
  const savedImages = storage.putObject.mock.calls.filter(([key]) =>
    key.endsWith('.png')
  );
  expect(savedImages).toHaveLength(7);
  for (const [, bytes] of savedImages)
    expect(new Uint8Array(bytes)).toEqual(png);
  expect(
    storage.putObject.mock.calls.filter(([key]) =>
      key.endsWith('thumbnail.webp')
    )
  ).toHaveLength(1);
});

it('额外图片沿用私有存储读取，拒绝越过任务目录的路径', async () => {
  storage.getObjectResponse.mockResolvedValue(new Response('image'));
  await readStoredAiTexture(`generations/${id}/extra_12.png`);
  expect(storage.getObjectResponse).toHaveBeenCalledWith(
    `generations/${id}/extra_12.png`
  );
  await expect(
    readStoredAiTexture(`generations/${id}/../receipt.json`)
  ).rejects.toThrow();
  expect(storage.getObjectResponse).toHaveBeenCalledTimes(1);
});
