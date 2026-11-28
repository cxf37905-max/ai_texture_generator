import { afterEach, expect, it, vi } from 'vitest';
import { prepareAiTextureImage } from '@/lib/textures/prepare-ai-texture-image';
import {
  AI_TEXTURE_MAX_UPLOAD_SIZE,
  getAiTextureImageTypeError,
} from '@/lib/textures/ai-texture-input-rules';

afterEach(() => vi.unstubAllGlobals());

function largeImage() {
  return new File([new Uint8Array(21 * 1024 * 1024)], 'large.png', {
    type: 'image/png',
  });
}

function mockCanvas(encoded: (options: ImageEncodeOptions) => Promise<Blob>) {
  const bitmap = { width: 6000, height: 3000, close: vi.fn() };
  const draw = vi.fn();
  const encode = vi.fn(encoded);
  const dimensions: number[][] = [];
  vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue(bitmap));
  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      constructor(
        public width: number,
        public height: number
      ) {
        dimensions.push([width, height]);
      }
      getContext() {
        return { drawImage: draw };
      }
      convertToBlob = encode;
    }
  );
  return { bitmap, draw, encode, dimensions };
}

it('小图直接沿用原文件，不解码或重复压缩', async () => {
  const file = new File(['small'], 'small.png', { type: 'image/png' });
  const decode = vi.fn();
  vi.stubGlobal('createImageBitmap', decode);
  expect(await prepareAiTextureImage(file)).toBe(file);
  expect(decode).not.toHaveBeenCalled();
});

it('超过 20 MB 的原图仍可选择，处理时保持比例，上传结果满足通道要求', async () => {
  const { bitmap, dimensions } = mockCanvas(
    async () => new Blob(['encoded'], { type: 'image/webp' })
  );
  const file = largeImage();
  expect(getAiTextureImageTypeError(file)).toBeUndefined();
  const prepared = await prepareAiTextureImage(file);
  expect(dimensions).toEqual([[4096, 2048]]);
  expect(prepared.type).toBe('image/webp');
  expect(prepared.name).toBe('large.webp');
  expect(prepared.size).toBeLessThanOrEqual(AI_TEXTURE_MAX_UPLOAD_SIZE);
  expect(file.size).toBe(21 * 1024 * 1024);
  expect(bitmap.close).toHaveBeenCalledOnce();
});

it('压缩仍太大时才逐步缩小，始终使用整张原图，不裁切', async () => {
  let calls = 0;
  const { dimensions, draw, encode } = mockCanvas(async () => {
    calls++;
    return new Blob(
      [new Uint8Array(calls <= 3 ? AI_TEXTURE_MAX_UPLOAD_SIZE + 1 : 30)],
      {
        type: 'image/webp',
      }
    );
  });
  await prepareAiTextureImage(largeImage());
  expect(dimensions).toEqual([
    [4096, 2048],
    [3072, 1536],
  ]);
  expect(encode.mock.calls.map(([options]) => options.quality)).toEqual([
    1, 0.92, 0.84, 1,
  ]);
  expect(draw.mock.calls.map((call) => call.slice(1))).toEqual([
    [0, 0, 4096, 2048],
    [0, 0, 3072, 1536],
  ]);
});

it('编码失败仍释放图片资源，并把失败交给页面展示', async () => {
  const { bitmap } = mockCanvas(async () => {
    throw new Error('encode failed');
  });
  await expect(prepareAiTextureImage(largeImage())).rejects.toThrow(
    'encode failed'
  );
  expect(bitmap.close).toHaveBeenCalledOnce();
});

it('不能因为启用大图处理就接受伪装成图片的其他文件格式', async () => {
  await expect(
    prepareAiTextureImage(
      new File(['<svg/>'], 'x.svg', {
        type: 'image/svg+xml',
      })
    )
  ).rejects.toThrow('PNG');
});
