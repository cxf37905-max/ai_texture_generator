import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const provider = vi.hoisted(() => ({
  submit: vi.fn(),
  upload: vi.fn(),
  status: vi.fn(),
  result: vi.fn(),
  send: vi.fn(),
}));
vi.mock('server-only', () => ({}));
vi.mock('@fal-ai/client', () => ({
  ApiError: class extends Error {},
  createFalClient: () => ({
    queue: provider,
    storage: { upload: provider.upload },
  }),
}));
import {
  readFalTexture,
  submitFalTexture,
} from '@/lib/textures/fal-texture-provider';

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('FAL_KEY', 'test-key');
  vi.stubGlobal('fetch', provider.send);
  provider.send.mockImplementation(async () =>
    Response.json({ request_id: 'queued-id' })
  );
  provider.upload.mockResolvedValue('https://v3.fal.media/input.png');
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('描述入口调用真实文字生成接口，并要求完整五张图', async () => {
  await submitFalTexture('description', 'Hand-painted dungeon bricks');
  expect(provider.upload).not.toHaveBeenCalled();
  expect(provider.send).toHaveBeenCalledWith(
    'https://queue.fal.run/fal-ai/patina/material',
    expect.objectContaining({ method: 'POST' })
  );
  expect(JSON.parse(provider.send.mock.calls[0][1].body)).toEqual(
    expect.objectContaining({
      prompt: 'Hand-painted dungeon bricks',
      image_size: { width: 2048, height: 2048 },
      maps: ['basecolor', 'normal', 'roughness', 'height', 'metalness'],
      enable_prompt_expansion: true,
    })
  );
});

it('平面图同时发送图片和额外要求，使用 2K 材质生成及自动扩写', async () => {
  const file = new File(['fixture'], 'wood.png', { type: 'image/png' });
  expect(
    await submitFalTexture(
      'image',
      'Dark brown old wooden planks with added scratches and wear.',
      file
    )
  ).toBe('queued-id');
  expect(provider.upload).toHaveBeenCalledWith(file);
  expect(provider.send).toHaveBeenCalledWith(
    'https://queue.fal.run/fal-ai/patina/material',
    expect.objectContaining({ method: 'POST' })
  );
  expect(JSON.parse(provider.send.mock.calls[0][1].body)).toEqual(
    expect.objectContaining({
      image_url: 'https://v3.fal.media/input.png',
      prompt: 'Dark brown old wooden planks with added scratches and wear.',
      image_size: { width: 2048, height: 2048 },
      num_images: 1,
      upscale_factor: 0,
      enable_prompt_expansion: true,
      maps: ['basecolor', 'normal', 'roughness', 'height', 'metalness'],
    })
  );
  expect(provider.send).toHaveBeenCalledTimes(1);
  expect(provider.submit).not.toHaveBeenCalled();
});

it('任意图片入口同时提交图片和用户指定的表面位置', async () => {
  await submitFalTexture(
    'photo',
    'The wood floor beside the sofa',
    new File(['fixture'], 'room.jpg')
  );
  expect(provider.send).toHaveBeenCalledWith(
    'https://queue.fal.run/fal-ai/patina/material/extract',
    expect.objectContaining({ method: 'POST' })
  );
  expect(JSON.parse(provider.send.mock.calls[0][1].body)).toEqual(
    expect.objectContaining({
      image_url: 'https://v3.fal.media/input.png',
      prompt: 'The wood floor beside the sofa',
    })
  );
});

it('付费提交遇到服务端错误只发送一次，不能被 SDK 隐式重发', async () => {
  provider.send.mockResolvedValue(new Response(null, { status: 503 }));
  await expect(submitFalTexture('description', 'Old wood')).rejects.toThrow(
    'HTTP 503'
  );
  expect(provider.send).toHaveBeenCalledTimes(1);
  expect(provider.submit).not.toHaveBeenCalled();
});

it('提交断网或回执没有任务编号时明确失败，不再次调用付费接口', async () => {
  provider.send.mockRejectedValueOnce(new TypeError('fetch failed'));
  await expect(submitFalTexture('description', 'Old wood')).rejects.toThrow(
    'fetch failed'
  );
  expect(provider.send).toHaveBeenCalledTimes(1);
  provider.send.mockClear();
  provider.send.mockResolvedValueOnce(Response.json({ request_id: '' }));
  await expect(submitFalTexture('description', 'Old wood')).rejects.toThrow();
  expect(provider.send).toHaveBeenCalledTimes(1);
});

it('排队时只读进度，不重复提交；完成后按 map_type 接回图', async () => {
  provider.status.mockResolvedValue({ status: 'IN_PROGRESS' });
  expect(await readFalTexture('description', 'job')).toBeNull();
  expect(provider.result).not.toHaveBeenCalled();
  provider.status.mockResolvedValue({ status: 'COMPLETED' });
  provider.result.mockResolvedValue({
    data: {
      images: ['basecolor', 'normal', 'roughness', 'height', 'metalness'].map(
        (map_type) => ({
          map_type,
          url: `https://v3.fal.media/${map_type}.png`,
        })
      ),
    },
  });
  expect((await readFalTexture('description', 'job'))?.color).toContain(
    'basecolor'
  );
  expect(provider.submit).not.toHaveBeenCalled();
  expect(provider.send).not.toHaveBeenCalled();
});
