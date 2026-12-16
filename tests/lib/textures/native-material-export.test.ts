import { readFile } from 'node:fs/promises';
import { gunzipSync, strFromU8, unzipSync } from 'fflate';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createMaterialDownload } from '@/lib/textures/export-textures';
import {
  defaultMaterialSettings,
  type TextureResult,
} from '@/lib/textures/material-presets';
import { readPngRaster, writePngRaster } from '@/lib/textures/png-raster';
import { readBlenderSettings } from '@/lib/textures/read-blender-settings';
import { gltfTextureTransform } from '@/lib/textures/material-texture-mapping';
import { aiTexturePreset } from '@/lib/textures/ai-texture-preset';
import { registerExternalMaterial } from '@/lib/textures/external-materials';
import {
  studioMaterialDefaults,
  studioMaterialRenderSettings,
} from '@/lib/textures/studio-material-profile';

const pixels = new Uint8ClampedArray([128, 128, 128, 255]);
const image = writePngRaster({
  width: 1,
  height: 1,
  channels: 4,
  bitDepth: 8,
  colorType: 6,
  pixels: new Uint8Array(pixels),
  chunks: [],
});

const channels = [
  'color',
  'height',
  'normal',
  'roughness',
  'metalness',
] as const;
const result: TextureResult = {
  size: 1,
  pixels: {
    color: pixels,
    height: pixels,
    normal: pixels,
    roughness: pixels,
    metalness: pixels,
  },
  maps: channels.map((channel) => ({
    id: channel,
    label: channel,
    channel,
    filename: `${channel}.png`,
    image: new Blob([new Uint8Array(image)]),
  })),
  originalFiles: Object.fromEntries(
    channels.map((channel) => [`${channel}.png`, image])
  ),
  renderSettings: {
    displacement: { scale: 0.035, midlevel: 0.44 },
    normalStrength: 0.8,
    roughness: 0.75,
    metalness: 0.5,
    ior: 1.48,
    transmission: 0,
    thickness: 0,
  },
  authorSettings: { displacement: { scale: 0.035, midlevel: 0.44 } },
};

beforeEach(() => {
  vi.stubGlobal(
    'location',
    new URL('blob:https://aitexture-generator.com/worker')
  );
});
afterEach(() => vi.unstubAllGlobals());

it('AI默认仍为1×，下载记录与原2×相同的铺法，图片字节保持不变', async () => {
  const preset = aiTexturePreset(
    {
      id: '0b193cf2-d709-4302-ae91-b4c4c09f27ef',
      method: 'description',
      status: 'completed',
      category: 'wood',
      credits: 15,
    },
    'wood'
  );
  registerExternalMaterial(preset);
  const settings = studioMaterialDefaults(preset.id);
  expect(settings.repeats).toBe(1);
  const archive = await createMaterialDownload(
    {
      ...result,
      renderSettings: studioMaterialRenderSettings(
        preset.id,
        settings.relief,
        true,
        'sphere'
      ),
    },
    settings,
    'textures'
  );
  const files = unzipSync(new Uint8Array(await archive.arrayBuffer()));
  const metadata = JSON.parse(strFromU8(files['material.json']));
  expect(metadata.adjustments.values.repeats).toBe(1);
  expect(metadata.renderSettings.textureMapping.scale).toEqual([2, 2]);
  expect(metadata.renderSettings.displacement.scale).toBe(0.025);
  expect(metadata.adjustments.bakedIntoImages).toBe(false);
  for (const bytes of Object.entries(files)
    .filter(([name]) => name.endsWith('.png'))
    .map(([, bytes]) => bytes))
    expect(bytes).toEqual(image);
});

it.each([
  'textures',
  'blender',
  'unity',
  'unity-urp',
  'unreal',
] as const)('%s 将重复、旋转、位置和起伏保存在材质设置中，原图不重排', async (target) => {
  vi.stubGlobal(
    'fetch',
    async (url: URL) =>
      new Response(new Uint8Array(await readFile(`public${url.pathname}`)))
  );
  const settings = {
    ...defaultMaterialSettings('wood'),
    repeats: 2,
    rotation: 90 as const,
    seed: 17,
  };
  const blob = await createMaterialDownload(result, settings, target);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let files: Record<string, Uint8Array>;
  if (target === 'unity' || target === 'unity-urp') {
    const tar = gunzipSync(bytes);
    const entries = new Map<string, Uint8Array>();
    for (let offset = 0; tar[offset]; ) {
      const header = tar.subarray(offset, offset + 512);
      const name = strFromU8(header.subarray(0, 100)).split('\0')[0];
      const length = Number.parseInt(strFromU8(header.subarray(124, 135)), 8);
      entries.set(name, tar.subarray(offset + 512, offset + 512 + length));
      offset += 512 + Math.ceil(length / 512) * 512;
    }
    files = Object.fromEntries(
      [...entries]
        .filter(([path]) => path.endsWith('/pathname'))
        .map(([path, name]) => [
          strFromU8(name).split('/').at(-1)!,
          entries.get(`${path.split('/')[0]}/asset`)!,
        ])
    );
    const material = strFromU8(
      Object.entries(files).find(([name]) => name.endsWith('.mat'))![1]
    );
    expect(material).toContain('m_Scale: {x: 2, y: 2}');
    expect(material).toContain('m_Offset: {x: 2, y: 0}');
    expect(strFromU8(files['README.txt'])).toContain(
      'does not have a texture-rotation input'
    );
  } else files = unzipSync(bytes);
  expect(files['Texture_01_color.png']).toEqual(image);
  expect(files['Texture_02_height.png']).toEqual(image);
  const metadata = JSON.parse(strFromU8(files['material.json']));
  expect(metadata.adjustments.bakedIntoImages).toBe(false);
  expect(metadata.renderSettings.textureMapping).toEqual({
    scale: [2, 2],
    offset: [2, 0],
    rotationDegrees: 90,
  });
  expect(strFromU8(files['README.txt'])).toContain('not changes to the images');
  if (target === 'unreal') {
    const glb = files['Texture-Material.glb'];
    const length = new DataView(glb.buffer, glb.byteOffset).getUint32(12, true);
    const gltf = JSON.parse(strFromU8(glb.subarray(20, 20 + length)));
    expect(gltf.extensionsUsed).toContain('KHR_texture_transform');
    const material = gltf.materials[0];
    for (const texture of [
      material.pbrMetallicRoughness.baseColorTexture,
      material.pbrMetallicRoughness.metallicRoughnessTexture,
      material.normalTexture,
    ]) {
      expect(texture.extensions.KHR_texture_transform).toEqual(
        gltfTextureTransform(metadata.renderSettings.textureMapping)
      );
    }
    const mtlx = strFromU8(files['Texture-Material.mtlx']);
    expect(mtlx).toContain('name="amount" type="float" value="90"');
    expect(mtlx).toContain(
      'name="texcoord" type="vector2" nodename="PatternOffset"'
    );
    expect(mtlx).toContain('name="amount" type="float" value="-90"');
  }
});

it.each([
  'textures',
  'blender',
  'unity',
  'unity-urp',
  'unreal',
] as const)('%s 下载保留未调整的长方形贴图原始字节', async (target) => {
  const rectangularPixels = new Uint8ClampedArray([
    ...pixels,
    60,
    80,
    100,
    255,
  ]);
  const original = writePngRaster({
    width: 2,
    height: 1,
    channels: 4,
    bitDepth: 8,
    colorType: 6,
    pixels: new Uint8Array(rectangularPixels),
    chunks: [],
  });
  vi.stubGlobal(
    'fetch',
    async (url: URL) =>
      new Response(new Uint8Array(await readFile(`public${url.pathname}`)))
  );
  const file = await createMaterialDownload(
    {
      ...result,
      size: 2,
      height: 1,
      pixels: {
        color: rectangularPixels,
        height: rectangularPixels,
        normal: rectangularPixels,
        roughness: rectangularPixels,
        metalness: rectangularPixels,
      },
      originalFiles: Object.fromEntries(
        channels.map((key) => [`${key}.png`, original])
      ),
    },
    defaultMaterialSettings('wood'),
    target
  );
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (target === 'unity' || target === 'unity-urp') {
    const archive = Buffer.from(gunzipSync(bytes));
    expect(archive.includes(Buffer.from(original))).toBe(true);
  } else {
    const archive = unzipSync(bytes);
    expect(archive['Texture_01_color.png']).toEqual(original);
    expect(archive['Texture_02_height.png']).toEqual(original);
  }
});

it('Blender 原生下载保留实际使用的高度距离和法线强度', async () => {
  vi.stubGlobal(
    'fetch',
    async (url: URL) =>
      new Response(new Uint8Array(await readFile(`public${url.pathname}`)))
  );
  const file = await createMaterialDownload(
    result,
    defaultMaterialSettings('wood'),
    'blender'
  );
  const archive = unzipSync(new Uint8Array(await file.arrayBuffer()));
  const bytes = archive['Texture-Material.blend'];
  expect(archive['Texture_02_height.png']).toEqual(image);
  const metadata = JSON.parse(strFromU8(archive['material.json']));
  expect(metadata.parameterSources.displacement.scale).toBe('author');
  expect(metadata.authorSettings.displacement.scale).toBe(0.035);
  expect(strFromU8(bytes.subarray(0, 7))).toBe('BLENDER');
  const settings = readBlenderSettings(bytes);
  expect(settings.displacement?.scale).toBeCloseTo(0.035);
  expect(settings.displacement?.midlevel).toBeCloseTo(0.44);
  expect(settings.normalStrength).toBeCloseTo(0.8);
});

it('Unity 原生包保留原图并将材质引用连接到包内贴图', async () => {
  const settings = { ...defaultMaterialSettings('wood'), relief: 1.5 };
  const file = await createMaterialDownload(result, settings, 'unity-urp');
  const tar = gunzipSync(new Uint8Array(await file.arrayBuffer()));
  const entries = new Map<string, Uint8Array>();
  for (let offset = 0; tar[offset]; ) {
    const header = tar.subarray(offset, offset + 512);
    const name = strFromU8(header.subarray(0, 100)).split('\0')[0];
    const length = Number.parseInt(strFromU8(header.subarray(124, 135)), 8);
    entries.set(name, tar.subarray(offset + 512, offset + 512 + length));
    offset += 512 + Math.ceil(length / 512) * 512;
  }
  function findAsset(filename: string) {
    const entry = [...entries].find(
      ([key, bytes]) =>
        key.endsWith('/pathname') && strFromU8(bytes).endsWith(filename)
    );
    if (!entry) throw new Error(`Missing Unity asset: ${filename}`);
    const id = entry[0].split('/')[0];
    return { id, bytes: entries.get(`${id}/asset`)! };
  }
  const material = strFromU8(findAsset('.mat').bytes);
  for (const texture of [
    'Texture_01_color.png',
    'Texture_02_height.png',
    'Texture_03_normal.png',
  ]) {
    const asset = findAsset(texture);
    expect(material).toContain(`guid: ${asset.id}`);
    expect(asset.bytes).toEqual(image);
  }
  expect(material).toContain('_Parallax: 0.035');
  expect(material).toContain('_BumpScale: 0.8');
  expect(
    readPngRaster(findAsset('Unity_Metallic_Smoothness.png').bytes).pixels
  ).toEqual(new Uint8Array([64, 0, 0, 159]));
  expect(
    JSON.parse(strFromU8(findAsset('material.json').bytes)).adjustments.values
      .reliefPercent
  ).toBe(150);
});

it('Unreal GLB 内嵌贴图并保留材质参数', async () => {
  const file = await createMaterialDownload(
    {
      ...result,
      pixels: {
        ...result.pixels,
        occlusion: new Uint8ClampedArray([64, 64, 64, 255]),
        specularLevel: new Uint8ClampedArray([73, 73, 73, 255]),
        anisotropyStrength: new Uint8ClampedArray([128, 128, 128, 255]),
      },
    },
    defaultMaterialSettings('wood'),
    'unreal'
  );
  const archive = unzipSync(new Uint8Array(await file.arrayBuffer()));
  const bytes = archive['Texture-Material.glb'];
  expect(archive['Texture_02_height.png']).toEqual(image);
  const materialX = strFromU8(archive['Texture-Material.mtlx']);
  expect(materialX).toContain('value="Texture_02_height.png"');
  expect(materialX).toContain(
    'name="displacementshader" type="displacementshader" nodename="SurfaceDisplacement"'
  );
  expect(materialX).toContain('name="in2" type="float" value="0.44"');
  expect(materialX).toContain('name="scale" type="float" value="0.035"');
  const header = new DataView(bytes.buffer);
  expect(header.getUint32(0, true)).toBe(0x46546c67);
  expect(header.getUint32(8, true)).toBe(bytes.length);
  const jsonSize = header.getUint32(12, true);
  const gltf = JSON.parse(strFromU8(bytes.subarray(20, 20 + jsonSize)));
  const material = gltf.materials[0];
  expect(material.name).toBe('Texture Material');
  expect(material.normalTexture.scale).toBe(0.8);
  expect(material.extensions.KHR_materials_ior.ior).toBe(1.48);
  expect(gltf.extensionsUsed).toContain('KHR_materials_anisotropy');
  const { specularTexture } = material.extensions.KHR_materials_specular;
  const specularImage =
    gltf.images[gltf.textures[specularTexture.index].source];
  const specularView = gltf.bufferViews[specularImage.bufferView];
  const specularStart = 28 + jsonSize + specularView.byteOffset;
  expect(
    readPngRaster(
      bytes.subarray(specularStart, specularStart + specularView.byteLength)
    ).pixels[3]
  ).toBe(73);
  expect(material.pbrMetallicRoughness.roughnessFactor).toBe(0.75);
  expect(material.pbrMetallicRoughness.metallicFactor).toBe(0.5);
  const packedImage =
    gltf.images[gltf.textures[material.occlusionTexture.index].source];
  const { byteOffset, byteLength } = gltf.bufferViews[packedImage.bufferView];
  const start = 28 + jsonSize + byteOffset;
  expect(
    readPngRaster(bytes.subarray(start, start + byteLength)).pixels
  ).toEqual(new Uint8Array([64, 128, 128, 255]));
});

it.each([
  'unity',
  'unity-urp',
] as const)('Unity %s 自动连接非金属的反光强度图', async (target) => {
  const file = await createMaterialDownload(
    {
      ...result,
      pixels: {
        ...result.pixels,
        specularLevel: new Uint8ClampedArray([128, 128, 128, 255]),
      },
      renderSettings: { ...result.renderSettings!, metalness: 0 },
    },
    defaultMaterialSettings('wood'),
    target
  );
  const archive = strFromU8(
    gunzipSync(new Uint8Array(await file.arrayBuffer()))
  );
  expect(archive).toContain('Unity_Specular_Smoothness.png');
  expect(archive).toContain('_SpecGlossMap:');
  expect(archive).not.toContain('_MetallicGlossMap:');
  expect(archive).toContain(
    target === 'unity-urp' ? '_SPECULAR_SETUP' : '_SPECGLOSSMAP'
  );
});
