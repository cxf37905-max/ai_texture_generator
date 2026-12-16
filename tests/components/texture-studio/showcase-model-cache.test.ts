import { beforeEach, expect, it, vi } from 'vitest';
import { MeshBasicMaterial } from 'three';
import { aiPreviewModels } from '@/lib/textures/ai-preview-settings';

const create = vi.hoisted(() => vi.fn());
vi.mock('@/components/texture-studio/material-showcase-model', () => ({
  createShowcaseModel: create,
}));
import { createShowcaseModelCache } from '@/components/texture-studio/showcase-model-cache';

beforeEach(() => {
  create.mockReset();
  create.mockImplementation(async (shape, material) => ({ shape, material }));
});

it('多次切换只读取每个模型一次，所有模型使用同一份材质和调整', async () => {
  const material = new MeshBasicMaterial();
  const cache = createShowcaseModelCache(material, 'assets/', 'models/');
  const box = await cache.get('table');
  await cache.get('sphere');
  expect(await cache.get('table')).toBe(box);
  expect(create).toHaveBeenCalledTimes(2);
  material.color.set('#ff0000');
  for (const call of create.mock.calls) expect(call[1]).toBe(material);
  expect(create.mock.calls[0][1].color.getHexString()).toBe('ff0000');
});

it('生成期间依次准备全部现有模型，重复准备不重复下载', async () => {
  const cache = createShowcaseModelCache(
    new MeshBasicMaterial(),
    'assets/',
    'models/'
  );
  const ready = vi.fn();
  await Promise.all([cache.preload(ready), cache.preload(ready)]);
  expect(create).toHaveBeenCalledTimes(aiPreviewModels.length);
  expect(ready).toHaveBeenCalledTimes(aiPreviewModels.length);
  for (const { id } of aiPreviewModels) await cache.get(id);
  expect(create).toHaveBeenCalledTimes(aiPreviewModels.length);
});

it('单个后台准备失败不会破坏当前模型，用户选择时可以重新读取这个文件', async () => {
  create.mockRejectedValueOnce(new Error('offline'));
  const cache = createShowcaseModelCache(
    new MeshBasicMaterial(),
    'assets/',
    'models/'
  );
  const ready = vi.fn();
  await cache.preload(ready);
  const first = aiPreviewModels[0].id;
  expect(ready).toHaveBeenCalledWith(first, false);
  await expect(cache.get(first)).resolves.toBeDefined();
  expect(create).toHaveBeenCalledTimes(aiPreviewModels.length + 1);
});
