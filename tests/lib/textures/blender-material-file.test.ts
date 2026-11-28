import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { createBlenderMaterial } from '@/lib/textures/blender-material-file';
import { materialRenderSettings } from '@/lib/textures/material-render-settings';

afterEach(() => vi.unstubAllGlobals());

it('后台线程使用完整站点地址读取 Blender 模板并生成材质文件', async () => {
  vi.stubGlobal(
    'location',
    new URL('blob:https://aitexture-generator.com/texture-worker')
  );
  const templateFetch = vi.fn(async (input: URL) => {
    const url = new URL(String(input));
    const filename = url.pathname.split('/').at(-1);
    if (
      url.origin !== 'https://aitexture-generator.com' ||
      !['material-template.blend.gz', 'material-template.json'].includes(
        filename ?? ''
      )
    ) {
      throw new Error(`模板地址不正确：${url.href}`);
    }
    const bytes = readFileSync(
      new URL(`../../../public/texture-export/${filename}`, import.meta.url)
    );
    return new Response(new Uint8Array(bytes));
  });
  vi.stubGlobal('fetch', templateFetch);

  const material = await createBlenderMaterial(
    {},
    materialRenderSettings('wood', 1)
  );

  expect(templateFetch.mock.calls.map(([url]) => url.href)).toEqual([
    'https://aitexture-generator.com/texture-export/material-template.blend.gz',
    'https://aitexture-generator.com/texture-export/material-template.json',
  ]);
  expect(await material.slice(0, 7).text()).toBe('BLENDER');
  expect(material.size).toBeGreaterThan(1000);
});
