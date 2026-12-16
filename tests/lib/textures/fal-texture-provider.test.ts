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
  prepareFalTexture,
  isTerminalFalFailure,
  submitFalTexture,
} from '@/lib/textures/fal-texture-provider';

async function submitPrepared(
  method: Parameters<typeof prepareFalTexture>[0],
  prompt: string,
  file?: File
) {
  return submitFalTexture(
    method,
    await prepareFalTexture(method, prompt, file),
    'https://test.example/callback'
  );
}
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

it.each([
  'description',
  'image',
  'photo',
] as const)('%s按用户选择提交真实1K，不在本地缩小2K结果', async (method) => {
  const file =
    method === 'description' ? undefined : new File(['image'], 'wood.png');
  const payload = await prepareFalTexture(method, 'wood', file, 1024);
  await submitFalTexture(method, payload, 'https://test.example/callback');
  expect(JSON.parse(provider.send.mock.calls[0][1].body)).toMatchObject({
    image_size: { width: 1024, height: 1024 },
    num_images: 1,
    upscale_factor: 0,
  });
  expect(provider.send).toHaveBeenCalledTimes(1);
});

it('描述入口调用真实文字生成接口，并要求完整五张图', async () => {
  await submitPrepared('description', 'Hand-painted dungeon bricks');
  expect(provider.upload).not.toHaveBeenCalled();
  expect(provider.send).toHaveBeenCalledWith(
    expect.stringContaining(
      'https://queue.fal.run/fal-ai/patina/material?fal_webhook='
    ),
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
    await submitPrepared(
      'image',
      'Dark brown old wooden planks with added scratches and wear.',
      file
    )
  ).toBe('queued-id');
  expect(provider.upload).toHaveBeenCalledWith(file);
  expect(provider.send).toHaveBeenCalledWith(
    expect.stringContaining(
      'https://queue.fal.run/fal-ai/patina/material?fal_webhook='
    ),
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
  await submitPrepared(
    'photo',
    'The wood floor beside the sofa',
    new File(['fixture'], 'room.jpg')
  );
  expect(provider.send).toHaveBeenCalledWith(
    expect.stringContaining(
      'https://queue.fal.run/fal-ai/patina/material/extract?fal_webhook='
    ),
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
  await expect(submitPrepared('description', 'Old wood')).rejects.toThrow(
    'HTTP 503'
  );
  expect(provider.send).toHaveBeenCalledTimes(1);
  expect(provider.submit).not.toHaveBeenCalled();
});

it('提交断网或回执无编号时向业务层报告不确定，不重发付费接口', async () => {
  provider.send.mockRejectedValueOnce(new TypeError('fetch failed'));
  await expect(submitPrepared('description', 'Old wood')).rejects.toThrow(
    'fetch failed'
  );
  expect(provider.send).toHaveBeenCalledTimes(1);
  provider.send.mockClear();
  provider.send.mockResolvedValueOnce(Response.json({ request_id: '' }));
  await expect(submitPrepared('description', 'Old wood')).rejects.toThrow();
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

it('只有平台完成结果明确带失败信息才判定最终失败，读取异常不算', async () => {
  provider.status.mockResolvedValue({
    status: 'COMPLETED',
    error: '模型明确失败',
  });
  let failure: unknown;
  try {
    await readFalTexture('description', 'request');
  } catch (error) {
    failure = error;
  }
  expect(isTerminalFalFailure(failure)).toBe(true);
  provider.status.mockResolvedValue({ status: 'COMPLETED' });
  provider.result.mockRejectedValueOnce(new Error('读取响应失败'));
  try {
    await readFalTexture('description', 'request');
  } catch (error) {
    failure = error;
  }
  expect(isTerminalFalFailure(failure)).toBe(false);
});
