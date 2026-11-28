import { renderTextureMap } from '@/lib/textures/texture-image';
import { expect, it } from 'vitest';

it('查看原始贴图时直接返回原文件，不经过画布、缩放或重新编码', async () => {
  const original = new Blob([new Uint8Array([137, 80, 78, 71, 0, 1, 2, 3])], {
    type: 'image/png',
  });
  expect(await renderTextureMap(original, 2048, false)).toBe(original);
});
