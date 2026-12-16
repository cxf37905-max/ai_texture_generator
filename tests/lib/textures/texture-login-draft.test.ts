import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import {
  discardTextureLoginDraft,
  saveTextureLoginDraft,
  takeTextureLoginDraft,
} from '@/lib/textures/texture-login-draft';

const records = new Map<IDBValidKey, unknown>();
const session = new Map<string, string>();

beforeEach(() => {
  records.clear();
  session.clear();
  vi.stubGlobal('sessionStorage', {
    getItem: (key: string) => session.get(key) ?? null,
    setItem: (key: string, value: string) => session.set(key, value),
    removeItem: (key: string) => session.delete(key),
  });
  vi.stubGlobal('indexedDB', {
    open: () => {
      const request: Partial<IDBOpenDBRequest> = {};
      const db = {
        close: vi.fn(),
        transaction: () => {
          const transaction: Record<string, unknown> = {};
          const finish = (result: unknown) => {
            queueMicrotask(() => (transaction.oncomplete as () => void)());
            return { result };
          };
          transaction.objectStore = () => ({
            put: (value: unknown, key: IDBValidKey) => {
              records.set(key, value);
              return finish(key);
            },
            get: (key: IDBValidKey) => finish(records.get(key)),
            delete: (key: IDBValidKey) => {
              records.delete(key);
              return finish(undefined);
            },
          });
          return transaction;
        },
      };
      Object.assign(request, { result: db });
      queueMicrotask(() =>
        request.onsuccess?.call(request as IDBOpenDBRequest, {} as Event)
      );
      return request;
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

const draft = () => ({
  method: 'description' as const,
  prompt: '灰色石灰岩地砖',
  originalName: '',
  pathname: '/',
});

it('保存文字并一次性恢复，恢复后删除本机副本', async () => {
  await saveTextureLoginDraft(draft());
  expect(await takeTextureLoginDraft('/')).toEqual(draft());
  expect(records.size).toBe(0);
  expect(session.size).toBe(0);
  expect(await takeTextureLoginDraft('/')).toBeNull();
});

it.each([
  1024, 2048,
] as const)('登录或支付后保留用户选择的分辨率 %i', async (resolution) => {
  await saveTextureLoginDraft({ ...draft(), resolution });
  expect((await takeTextureLoginDraft('/'))?.resolution).toBe(resolution);
});

it.each([
  'image',
  'photo',
] as const)('%s 保留原图片文件和显示名称', async (method) => {
  const file = new File(['image-bytes'], 'optimized.webp', {
    type: 'image/webp',
  });
  const input = { ...draft(), method, file, originalName: '拍摄的地面.png' };
  await saveTextureLoginDraft(input);
  const restored = await takeTextureLoginDraft('/');
  expect(restored).toEqual(input);
  expect(await restored!.file!.text()).toBe('image-bytes');
});

it('不同页面不套用草稿，当前标签页没有标记时不读取其他标签页内容', async () => {
  await saveTextureLoginDraft(draft());
  expect(await takeTextureLoginDraft('/pricing')).toBeNull();
  expect(records.size).toBe(1);
  const ownSession = new Map(session);
  session.clear();
  expect(await takeTextureLoginDraft('/')).toBeNull();
  for (const [key, value] of ownSession) session.set(key, value);
  expect(await takeTextureLoginDraft('/')).toEqual(draft());
});

it('取消登录清除暂存，不清空用户当前页面里的输入', async () => {
  const input = draft();
  await saveTextureLoginDraft(input);
  await discardTextureLoginDraft();
  expect(await takeTextureLoginDraft('/')).toBeNull();
  expect(records.size).toBe(0);
  expect(input.prompt).toBe('灰色石灰岩地砖');
});

it('同一标签页再次保存覆盖旧草稿，不累积图片', async () => {
  await saveTextureLoginDraft(draft());
  await saveTextureLoginDraft({ ...draft(), prompt: '更新后的描述' });
  expect(records.size).toBe(1);
  expect((await takeTextureLoginDraft('/'))?.prompt).toBe('更新后的描述');
});

it('拒绝超限图片，不记录不能用于生成的文件', async () => {
  const file = new File([new Uint8Array(4 * 1024 * 1024 + 1)], 'large.png', {
    type: 'image/png',
  });
  await expect(
    saveTextureLoginDraft({ ...draft(), method: 'image', file })
  ).rejects.toThrow();
  expect(records.size).toBe(0);
});
