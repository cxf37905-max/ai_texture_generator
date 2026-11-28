import { expect, it, vi } from 'vitest';
import {
  cachedMaterialMap,
  loadMaterialMap,
} from '@/lib/textures/material-map-cache';
import {
  defaultMaterialSettings,
  type TexturePreview,
} from '@/lib/textures/material-presets';

function preview(): TexturePreview {
  const maps = [
    {
      id: 'color',
      channel: 'color' as const,
      label: 'Base color',
      filename: 'color.png',
      image: new Blob(['原图']),
    },
  ];
  return {
    material: 'wood',
    size: 2,
    thumbnailStrip: new Blob(),
    maps,
    originalPreview: { maps, pixels: {}, colorAlpha: false },
  };
}

it('原图与不影响当前贴图的调整直接显示，不再发送处理请求', async () => {
  const source = preview();
  const settings = {
    ...defaultMaterialSettings('wood'),
    detailStrength: 5,
    relief: 6,
    roughnessAdjustment: -0.8,
  };
  const create = vi.fn(async () => new Blob());
  expect(cachedMaterialMap(source, settings, 'color', false)).toBe(
    source.maps[0].image
  );
  expect(await loadMaterialMap(source, settings, 'color', false, create)).toBe(
    source.maps[0].image
  );
  expect(create).not.toHaveBeenCalled();
});

it('同一调整只处理一次，再次打开立即拿到已处理图片', async () => {
  const source = preview();
  const settings = { ...defaultMaterialSettings('wood'), brightness: 0.3 };
  const image = new Blob(['调整后']);
  const create = vi.fn(async () => image);
  const first = loadMaterialMap(source, settings, 'color', false, create);
  expect(loadMaterialMap(source, settings, 'color', false, create)).toBe(first);
  expect(await first).toBe(image);
  expect(cachedMaterialMap(source, settings, 'color', false)).toBe(image);
  expect(
    await loadMaterialMap(
      source,
      { ...settings, detailStrength: 5 },
      'color',
      false,
      create
    )
  ).toBe(image);
  expect(create).toHaveBeenCalledTimes(1);
});

it('新的颜色调整与新的材质数据不会复用旧图片，处理失败后可手动再试', async () => {
  const source = preview();
  const settings = { ...defaultMaterialSettings('wood'), brightness: 0.3 };
  const create = vi
    .fn()
    .mockRejectedValueOnce(new Error('图片处理失败'))
    .mockResolvedValueOnce(new Blob(['恢复']));
  await expect(
    loadMaterialMap(source, settings, 'color', false, create)
  ).rejects.toThrow('图片处理失败');
  expect(cachedMaterialMap(source, settings, 'color', false)).toBeUndefined();
  await loadMaterialMap(source, settings, 'color', false, create);
  expect(create).toHaveBeenCalledTimes(2);
  expect(
    cachedMaterialMap(source, { ...settings, brightness: 0.4 }, 'color', false)
  ).toBeUndefined();
  expect(
    cachedMaterialMap(preview(), settings, 'color', false)
  ).toBeUndefined();
});
