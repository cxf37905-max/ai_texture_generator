import { expect, it } from 'vitest';
import originals from '@/lib/textures/catalog/original-files.json';
import { identifyMaterialMap } from '@/lib/textures/source-material-maps';
import { sourceFileManifest } from '@/lib/textures/source-file-manifest';
import {
  authorMapRole,
  previewMapsWithPackedOcclusion,
} from '@/lib/textures/author-map-roles';

it('扫描所有直连素材，颜色、OpenGL 法线和高度都能识别', () => {
  for (const [asset, files] of Object.entries(originals)) {
    const channels = new Set(
      files.map((file) => identifyMaterialMap(file.name).channel)
    );
    for (const channel of ['color', 'normal', 'height'] as const)
      expect(channels.has(channel), `${asset} 缺少 ${channel}`).toBe(true);
    expect(new Set(files.map((file) => file.name)).size).toBe(files.length);
  }
});

it('DirectX 法线、合并图和拉丝方向保留为独立图，不冒充颜色或 OpenGL 法线', () => {
  expect(identifyMaterialMap('brick_nor_dx_2k.png').channel).toBeUndefined();
  expect(identifyMaterialMap('brick_normal_directx_2k.png').label).toBe(
    'Normal · DirectX'
  );
  expect(identifyMaterialMap('brick_normal_opengl_2k.png').channel).toBe('normal');
  expect(identifyMaterialMap('brick_arm_2k.png').label).toBe(
    'Packed surface maps'
  );
  expect(identifyMaterialMap('brick_anisotropy_rotation_2k.png').label).toBe(
    'Anisotropy rotation'
  );
});

it('特殊效果有明确用途，区域遮罩不会被错当作透明图', () => {
  for (const [name, channel] of [
    ['cloth_spec_ior_2k.png', 'specularLevel'],
    ['stone_spec_2k.png', 'specular'],
    ['cloth_anisotropy_strength_2k.png', 'anisotropyStrength'],
    ['cloth_anisotropy_rotation_2k.png', 'anisotropyRotation'],
    ['snow_translucent_2k.png', 'translucency'],
    ['skin_scattering.png', 'scattering'],
    ['hcm.png', 'hardcodedMetal'],
  ])
    expect(identifyMaterialMap(name).channel).toBe(channel);
  expect(identifyMaterialMap('paving_mask_2k.png').channel).toBeUndefined();
  expect(identifyMaterialMap('metal_opacity.png').channel).toBe('opacity');
});

it('来源清单包含作者全部图片，不只包含渲染用的固定通道', async () => {
  for (const [asset, files] of Object.entries(originals)) {
    const manifest = sourceFileManifest(asset, files);
    expect(manifest.kind).toBe('images');
    if (manifest.kind === 'images') expect(manifest.files).toEqual(files);
  }
});

it('只有确认有遮蔽数据的合并图会补给预览，并优先使用独立遮蔽图', () => {
  const image = new Blob(['原图']);
  const packed = {
    id: 'original:cobblestone_01_arm_2k.png',
    filename: 'cobblestone_01_arm_2k.png',
    label: 'Packed surface maps',
    image,
  };
  const maps = [packed];
  const preview = previewMapsWithPackedOcclusion(
    'external-ph_cobblestone_01',
    maps
  );
  expect(preview[0]).toEqual({ ...packed, channel: 'occlusion' });
  expect(preview[0].image).toBe(image);
  expect(maps[0]).not.toHaveProperty('channel');
  expect(previewMapsWithPackedOcclusion('ph_cobblestone_floor_13', maps)).toBe(
    maps
  );
  const withSeparate = [
    ...maps,
    {
      ...packed,
      filename: 'cobblestone_01_ao_2k.png',
      channel: 'occlusion' as const,
    },
  ];
  expect(
    previewMapsWithPackedOcclusion('ph_cobblestone_01', withSeparate)
  ).toBe(withSeparate);
});

it('按作者工程连接区分旧版高光图的强度和颜色用途', () => {
  expect(
    authorMapRole(
      'external-ph_rocky_terrain_02',
      'rocky_terrain_02_spec_2k.png'
    )
  ).toBe('specularLevel');
  expect(
    authorMapRole('ph_rocky_terrain_03', 'rocky_terrain_03_spec_1k.png')
  ).toBe('specularLevel');
  expect(
    authorMapRole('ph_bark_brown_01', 'bark_brown_01_spec_2k.png')
  ).toBeUndefined();
  expect(authorMapRole('ph_brown_mud_03', 'brown_mud_03_spec_2k.png')).toBe(
    'roughness'
  );
});
