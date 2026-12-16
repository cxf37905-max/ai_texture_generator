import { beforeEach, expect, it, vi } from 'vitest';
const fixture = vi.hoisted(() => ({
  token: vi.fn(),
  verify: vi.fn(),
  receive: vi.fn(),
  poll: vi.fn(),
  after: [] as (() => Promise<void>)[],
}));
vi.mock('@/lib/textures/fal-texture-webhook-url', () => ({
  validFalTextureCallbackToken: fixture.token,
}));
vi.mock('@/lib/textures/verify-fal-texture-webhook', () => ({
  verifyFalTextureWebhook: fixture.verify,
}));
vi.mock('@/lib/textures/ai-texture-jobs', () => ({
  receiveFalTextureCallback: fixture.receive,
}));
vi.mock('@/lib/textures/poll-ai-texture-jobs', () => ({
  pollAiTextureJob: fixture.poll,
}));
vi.mock('next/server', () => ({
  after: (callback: () => Promise<void>) => fixture.after.push(callback),
}));
import { POST } from '@/app/api/webhooks/fal/textures/[id]/route';
const id = '0b193cf2-d709-4302-ae91-b4c4c09f27ef';
const context = { params: Promise.resolve({ id }) };
const request = (status = 'OK') =>
  new Request(
    `https://public.example/api/webhooks/fal/textures/${id}?token=test`,
    {
      method: 'POST',
      body: JSON.stringify({ request_id: 'provider-id', status }),
    }
  );
beforeEach(() => {
  vi.resetAllMocks();
  fixture.after = [];
  fixture.token.mockReturnValue(true);
  fixture.verify.mockResolvedValue(true);
  fixture.receive.mockResolvedValue({ status: 'queued' });
});
it('本地任务口令或平台签名错误时不得改任务和积分', async () => {
  fixture.token.mockReturnValue(false);
  expect((await POST(request(), context)).status).toBe(401);
  expect(fixture.verify).not.toHaveBeenCalled();
  expect(fixture.receive).not.toHaveBeenCalled();
  fixture.token.mockReturnValue(true);
  fixture.verify.mockResolvedValue(false);
  expect((await POST(request(), context)).status).toBe(401);
  expect(fixture.receive).not.toHaveBeenCalled();
});
it('成功回调只绑定已有任务并查原结果，不调用生成接口', async () => {
  expect((await POST(request(), context)).status).toBe(200);
  expect(fixture.receive).toHaveBeenCalledWith(id, 'provider-id', false);
  await fixture.after[0]();
  expect(fixture.poll).toHaveBeenCalledWith(id);
});
it('只有通过验签的明确 ERROR 才传入失败结算入口', async () => {
  fixture.receive.mockResolvedValue({ status: 'failed' });
  expect((await POST(request('ERROR'), context)).status).toBe(200);
  expect(fixture.receive).toHaveBeenCalledWith(id, 'provider-id', true);
  expect(fixture.after).toHaveLength(0);
});
it('未知状态不能误认为生成失败', async () => {
  expect((await POST(request('TIMEOUT'), context)).status).toBe(400);
  expect(fixture.receive).not.toHaveBeenCalled();
});
