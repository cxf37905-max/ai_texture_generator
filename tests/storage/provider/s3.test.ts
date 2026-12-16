import { beforeEach, expect, it, vi } from 'vitest';
const fixture = vi.hoisted(() => ({ put: vi.fn(), read: vi.fn() }));
vi.mock('s3mini', () => ({
  S3mini: class {
    putObject = fixture.put;
    getObjectArrayBuffer = fixture.read;
  },
}));
import { S3Provider } from '@/storage/provider/s3';
const config = {
  region: 'auto',
  endpoint: 'https://storage.example.com',
  accessKeyId: 'test-key',
  secretAccessKey: 'test-secret',
  bucketName: 'test-bucket',
};
beforeEach(() => {
  vi.clearAllMocks();
  fixture.put.mockResolvedValue(new Response(null, { status: 200 }));
  fixture.read.mockResolvedValue(new ArrayBuffer(3));
});
it('私有桶头像使用网站读取地址，文件仍放在avatars目录', async () => {
  const result = await new S3Provider(config).uploadFile({
    file: Buffer.from([1]),
    filename: 'profile.PNG',
    contentType: 'image/png',
    folder: 'avatars',
  });
  expect(result.key).toMatch(/^avatars\/[0-9a-f-]+\.png$/);
  expect(result.url).toBe(`/api/storage/${result.key}`);
});
it('已配置公开地址时沿用公开地址，其他上传目录沿用原规则', async () => {
  const publicResult = await new S3Provider({
    ...config,
    publicUrl: 'https://cdn.example.com',
  }).uploadFile({
    file: Buffer.from([1]),
    filename: 'profile.jpg',
    contentType: 'image/jpeg',
    folder: 'avatars',
  });
  expect(publicResult.url).toBe(`https://cdn.example.com/${publicResult.key}`);
  const other = await new S3Provider(config).uploadFile({
    file: Buffer.from([1]),
    filename: 'image.webp',
    contentType: 'image/webp',
    folder: 'images',
  });
  expect(other.url).toBe(`${config.endpoint}/${other.key}`);
});
it('读取走存储提供商，并把缺失文件结果交给调用方', async () => {
  const provider = new S3Provider(config);
  expect((await provider.readFile('avatars/example.png'))?.byteLength).toBe(3);
  fixture.read.mockResolvedValue(null);
  expect(await provider.readFile('avatars/missing.png')).toBeNull();
});
