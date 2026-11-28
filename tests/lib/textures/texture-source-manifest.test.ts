import {
  textureSourceManifest,
  textureSourceThumbnail,
} from '@/lib/textures/texture-source-manifest';
import { expect, it } from 'vitest';

it('gl_ 材质解析出全通道 manifest', async () => {
  const manifest = await textureSourceManifest(
    'external-gl_Stylized_Stone_Wall_001',
    1024
  );
  expect(manifest.kind).toBe('images');
  const channels = manifest.kind === 'images' ? manifest.channels : {};
  expect(channels.color?.url).toMatch(/^https:\/\/drive\.google\.com/);
  expect(channels.normal?.url).toMatch(/^https:\/\/drive\.google\.com/);
  expect(channels.height?.url).toBeTruthy();
  expect(channels.roughness?.url).toBeTruthy();
});

it('gl_ 缩略图取 CSV 缩略列', () => {
  expect(textureSourceThumbnail('external-gl_Stylized_Stone_Wall_001')).toMatch(
    /^https:\/\//
  );
});

it('未知 gl_ 材质快速失败', async () => {
  await expect(
    textureSourceManifest('external-gl_Not_A_Real_Material_999', 1024)
  ).rejects.toThrow(/Unknown stylized library material/);
});
