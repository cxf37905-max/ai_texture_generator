import { beforeEach, describe, expect, it, vi } from 'vitest';
const fixture = vi.hoisted(() => ({ session: vi.fn(), read: vi.fn() }));
vi.mock('@/lib/require-session', () => ({
  requireSession: fixture.session,
  unauthorizedResponse: () => new Response('Unauthorized', { status: 401 }),
}));
vi.mock('@/storage', () => ({ readFile: fixture.read }));
import { GET } from '@/app/api/storage/avatars/[filename]/route';

const filename = '89d192a1-18ba-43e1-a5de-9bc04f41a814.png';
const request = (name = filename) =>
  GET(new Request(`http://localhost/api/storage/avatars/${name}`), {
    params: Promise.resolve({ filename: name }),
  });
beforeEach(() => {
  vi.clearAllMocks();
  fixture.session.mockResolvedValue({ user: { id: 'avatar-owner' } });
  fixture.read.mockResolvedValue(new Uint8Array([1, 2, 3]).buffer);
});
describe('私有存储中的头像读取', () => {
  it('未登录不能读取，也不会访问存储', async () => {
    fixture.session.mockResolvedValue(null);
    expect((await request()).status).toBe(401);
    expect(fixture.read).not.toHaveBeenCalled();
  });
  it('登录后只能读取头像目录的受支持图片', async () => {
    const response = await request();
    expect(response.status).toBe(200);
    expect(fixture.read).toHaveBeenCalledWith(`avatars/${filename}`);
    expect(response.headers.get('Content-Type')).toBe('image/png');
    expect(response.headers.get('Cache-Control')).toContain('private');
    expect([...new Uint8Array(await response.arrayBuffer())]).toEqual([
      1, 2, 3,
    ]);
  });
  it.each([
    '../secret.png',
    '../generations/result.png',
    'file.svg',
    'file.html',
    'unknown.png',
  ])('拒绝无效路径或格式：%s', async (name) => {
    expect((await request(name)).status).toBe(404);
    expect(fixture.read).not.toHaveBeenCalled();
  });
  it('图片不存在时返回404', async () => {
    fixture.read.mockResolvedValue(null);
    expect((await request()).status).toBe(404);
  });
});
