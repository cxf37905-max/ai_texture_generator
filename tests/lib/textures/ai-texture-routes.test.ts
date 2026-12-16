import { beforeEach, describe, expect, it, vi } from 'vitest';
const fixtures = vi.hoisted(() => ({
  session: vi.fn(),
  create: vi.fn(),
  find: vi.fn(),
  refresh: vi.fn(),
  readStored: vi.fn(),
}));
vi.mock('server-only', () => ({}));
vi.mock('@/lib/require-session', () => ({
  requireSession: fixtures.session,
  unauthorizedResponse: () => new Response('Unauthorized', { status: 401 }),
}));
vi.mock('@/lib/textures/ai-texture-jobs', () => ({
  createAiTextureJob: fixtures.create,
  findAiTextureJob: fixtures.find,
  refreshAiTextureJob: fixtures.refresh,
  publicAiTextureJob: (job: unknown) => job,
}));
vi.mock('@/lib/textures/ai-texture-config', () => ({
  aiTexturePrices: () => ({ description: 7, image: 3, photo: 9 }),
}));
vi.mock('@/lib/textures/ai-texture-storage', () => ({
  readStoredAiTexture: fixtures.readStored,
}));
import { POST } from '@/app/api/texture-generation/route';
import { DuplicateAiTextureError } from '@/lib/textures/duplicate-ai-texture-error';
import { GET } from '@/app/api/texture-generation/[id]/route';
import { GET as GET_MAP } from '@/app/api/texture-generation/[id]/maps/[channel]/route';

const id = '0b193cf2-d709-4302-ae91-b4c4c09f27ef';
function request(origin = 'http://localhost:3000') {
  const body = new FormData();
  for (const [key, value] of Object.entries({
    id,
    method: 'description',
    category: 'wood',
    prompt: 'Oak',
    userId: 'intruder',
    credits: '0',
  }))
    body.set(key, value);
  return new Request('http://localhost:3000/api/texture-generation', {
    method: 'POST',
    headers: { origin },
    body,
  });
}
beforeEach(() => {
  vi.clearAllMocks();
  fixtures.session.mockResolvedValue({ user: { id: 'owner' } });
  fixtures.find.mockResolvedValue(undefined);
  fixtures.create.mockResolvedValue({ id, status: 'queued', credits: 7 });
});

describe('生成接口登录和归属验证', () => {
  it('所有付费操作、进度和贴图在未登录时被拒绝', async () => {
    fixtures.session.mockResolvedValue(null);
    expect((await POST(request())).status).toBe(401);
    const context = { params: Promise.resolve({ id, channel: 'normal' }) };
    expect(
      (await GET(new Request('http://localhost:3000'), context)).status
    ).toBe(401);
    expect(
      (await GET_MAP(new Request('http://localhost:3000'), context)).status
    ).toBe(401);
    expect(fixtures.create).not.toHaveBeenCalled();
    expect(fixtures.find).not.toHaveBeenCalled();
  });
  it('不能跨站发起付费任务', async () => {
    expect((await POST(request('https://evil.example'))).status).toBe(403);
    expect(fixtures.create).not.toHaveBeenCalled();
  });
  it('忽略客户端伪造的账号和积分，使用模板会话中的账号', async () => {
    expect((await POST(request())).status).toBe(202);
    expect(fixtures.create).toHaveBeenCalledWith(
      'owner',
      {
        id,
        method: 'description',
        resolution: 2048,
        category: 'wood',
        prompt: 'Oak',
      },
      undefined,
      false
    );
  });
  it('查进度和下载贴图都必须带上当前账号，不能读取别人的生成结果', async () => {
    const context = { params: Promise.resolve({ id, channel: 'color' }) };
    expect(
      (await GET(new Request('http://localhost:3000'), context)).status
    ).toBe(404);
    expect(
      (await GET_MAP(new Request('http://localhost:3000'), context)).status
    ).toBe(404);
    expect(fixtures.find).toHaveBeenCalledWith(id, 'owner');
    expect(fixtures.refresh).not.toHaveBeenCalled();
  });
  it('相同内容正在生成时返回可确认的409，不冒充生成失败或积分不足', async () => {
    fixtures.create.mockRejectedValueOnce(new DuplicateAiTextureError(id));
    const response = await POST(request());
    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({
      code: 'DUPLICATE_GENERATION',
    });
    expect(fixtures.create).toHaveBeenCalledTimes(1);
  });
  it('额外图片只能读取当前用户已完成任务中保存的文件', async () => {
    fixtures.find.mockResolvedValue({
      status: 'completed',
      storedMaps: {
        extra_1: `generations/${id}/extra_1.png`,
      },
    });
    fixtures.readStored.mockResolvedValue(new Response('original-image'));
    const response = await GET_MAP(new Request('http://localhost:3000'), {
      params: Promise.resolve({ id, channel: 'extra_1' }),
    });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('original-image');
    expect(fixtures.find).toHaveBeenCalledWith(id, 'owner');
    expect(fixtures.readStored).toHaveBeenCalledWith(
      `generations/${id}/extra_1.png`
    );
    expect(
      (
        await GET_MAP(new Request('http://localhost:3000'), {
          params: Promise.resolve({ id, channel: 'extra_2' }),
        })
      ).status
    ).toBe(404);
    expect(
      (
        await GET_MAP(new Request('http://localhost:3000'), {
          params: Promise.resolve({ id, channel: '../receipt' }),
        })
      ).status
    ).toBe(400);
    expect(fixtures.readStored).toHaveBeenCalledTimes(1);
  });
  it('明确确认再次生成时传递确认意图，用户和费用仍取服务端规则', async () => {
    const original = request();
    const body = await original.formData();
    body.set('allowDuplicate', 'true');
    expect(
      (
        await POST(
          new Request(original.url, {
            method: 'POST',
            headers: { origin: 'http://localhost:3000' },
            body,
          })
        )
      ).status
    ).toBe(202);
    expect(fixtures.create).toHaveBeenCalledWith(
      'owner',
      expect.any(Object),
      undefined,
      true
    );
  });
});
