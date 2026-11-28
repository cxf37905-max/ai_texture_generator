import { strToU8 } from 'fflate';
import type { TextureSurfacePixels } from './material-presets';
import type { MaterialRenderSettings } from './material-render-settings';
import { writePngRaster } from './png-raster';
import { createUnityPackage, type UnityAsset } from './unity-package-archive';

export interface NativeMaterialMap {
  file: string;
  type: string;
  channel?: keyof TextureSurfacePixels;
}

interface UnityMaterialInput {
  material: string;
  files: Record<string, Uint8Array>;
  maps: NativeMaterialMap[];
  pixels: TextureSurfacePixels;
  size: number;
  height?: number;
  settings: MaterialRenderSettings;
  urp: boolean;
}

function guid() {
  return crypto.randomUUID().replaceAll('-', '');
}

function textureMetadata(id: string, map: NativeMaterialMap) {
  const color =
    map.channel === 'color' ||
    map.channel === 'emission' ||
    map.channel === 'specular';
  const normal = map.channel === 'normal' || map.type === 'Normal · DirectX';
  return `fileFormatVersion: 2
guid: ${id}
TextureImporter:
  serializedVersion: 13
  mipmaps:
    enableMipMap: 1
    sRGBTexture: ${color ? 1 : 0}
  bumpmap:
    convertToNormalMap: 0
    flipGreenChannel: ${map.type === 'Normal · DirectX' ? 1 : 0}
  textureType: ${normal ? 1 : 0}
  textureShape: 1
  maxTextureSize: 2048
  nPOTScale: 0
  textureSettings:
    serializedVersion: 2
    filterMode: 1
    aniso: 1
    wrapU: 0
    wrapV: 0
    wrapW: 0
  alphaSource: 1
  alphaIsTransparency: 0
  platformSettings:
  - serializedVersion: 4
    buildTarget: DefaultTexturePlatform
    maxTextureSize: 2048
    textureFormat: -1
    textureCompression: 0
`;
}

function rgbaTexture(size: number, height: number, pixels: Uint8Array) {
  return writePngRaster({
    width: size,
    height,
    channels: 4,
    bitDepth: 8,
    colorType: 6,
    pixels,
    chunks: [],
  });
}

// Unity 的标准材质从同一张图读取金属度和光滑度。原图仍完整保留。
function metalAndSmoothness(
  pixels: TextureSurfacePixels,
  settings: MaterialRenderSettings
) {
  const packed = new Uint8Array(pixels.roughness.length);
  for (let offset = 0; offset < packed.length; offset += 4) {
    packed[offset] = Math.round(pixels.metalness[offset] * settings.metalness);
    packed[offset + 3] =
      255 - Math.round(pixels.roughness[offset] * settings.roughness);
  }
  return packed;
}

function specularAndSmoothness(
  pixels: TextureSurfacePixels,
  settings: MaterialRenderSettings
) {
  const packed = new Uint8Array(pixels.roughness.length);
  const reflectance = ((settings.ior - 1) / (settings.ior + 1)) ** 2;
  for (let offset = 0; offset < packed.length; offset += 4) {
    const strength = (pixels.specularLevel?.[offset] ?? 255) / 255;
    for (let channel = 0; channel < 3; channel++) {
      const color = (pixels.specular?.[offset + channel] ?? 255) / 255;
      const linear =
        color <= 0.04045 ? color / 12.92 : ((color + 0.055) / 1.055) ** 2.4;
      const specular = reflectance * strength * linear;
      const encoded =
        specular <= 0.0031308
          ? specular * 12.92
          : 1.055 * specular ** (1 / 2.4) - 0.055;
      packed[offset + channel] = Math.round(encoded * 255);
    }
    packed[offset + 3] =
      255 - Math.round(pixels.roughness[offset] * settings.roughness);
  }
  return packed;
}

function unityMaterialYaml(
  name: string,
  maps: Record<string, string>,
  settings: MaterialRenderSettings,
  urp: boolean,
  transparent: boolean,
  specular: boolean
) {
  const mapping = settings.textureMapping;
  const shader = urp
    ? '{fileID: 4800000, guid: 933532a4fcc9baf4fa0491de14d08ed7, type: 3}'
    : `{fileID: ${specular ? 45 : 46}, guid: 0000000000000000f000000000000000, type: 0}`;
  const keywords = [
    maps._BumpMap && '_NORMALMAP',
    maps._ParallaxMap && '_PARALLAXMAP',
    maps._EmissionMap && '_EMISSION',
    urp
      ? '_METALLICSPECGLOSSMAP'
      : specular
        ? '_SPECGLOSSMAP'
        : '_METALLICGLOSSMAP',
    urp && specular && '_SPECULAR_SETUP',
    urp && maps._OcclusionMap && '_OCCLUSIONMAP',
    transparent && (urp ? '_SURFACE_TYPE_TRANSPARENT' : '_ALPHABLEND_ON'),
  ].filter(Boolean);
  const floats: Record<string, number> = {
    _BumpScale: settings.normalStrength,
    _Parallax: settings.displacement.scale,
    _Metallic: settings.metalness,
    _OcclusionStrength: 1,
    _SrcBlend: transparent ? 5 : 1,
    _DstBlend: transparent ? 10 : 0,
    _ZWrite: transparent ? 0 : 1,
    ...(urp
      ? {
          _Smoothness: 1,
          _WorkflowMode: specular ? 0 : 1,
          _Surface: transparent ? 1 : 0,
          _Blend: 0,
          _AlphaClip: 0,
        }
      : { _GlossMapScale: 1, _Mode: transparent ? 2 : 0 }),
  };
  const textures = Object.entries(maps).map(
    ([key, id]) => `    - ${key}:
        m_Texture: {fileID: 2800000, guid: ${id}, type: 3}
        m_Scale: {x: ${mapping?.scale[0] ?? 1}, y: ${mapping?.scale[1] ?? 1}}
        m_Offset: {x: ${mapping?.offset[0] ?? 0}, y: ${mapping?.offset[1] ?? 0}}`
  );
  return `%YAML 1.1
%TAG !u! tag:unity3d.com,2011:
--- !u!21 &2100000
Material:
  serializedVersion: 8
  m_ObjectHideFlags: 0
  m_Name: ${name}
  m_Shader: ${shader}
  m_ValidKeywords:
${keywords.map((keyword) => `  - ${keyword}`).join('\n')}
  m_InvalidKeywords: []
  m_LightmapFlags: ${maps._EmissionMap ? 2 : 4}
  m_EnableInstancingVariants: 0
  m_DoubleSidedGI: 0
  m_CustomRenderQueue: ${transparent ? 3000 : -1}
  stringTagMap: ${transparent ? '{RenderType: Transparent}' : '{}'}
  disabledShaderPasses: []
  m_SavedProperties:
    serializedVersion: 3
    m_TexEnvs:
${textures.join('\n')}
    m_Ints: []
    m_Floats:
${Object.entries(floats)
  .map(([key, value]) => `    - ${key}: ${value}`)
  .join('\n')}
    m_Colors:
    - ${urp ? '_BaseColor' : '_Color'}: {r: 1, g: 1, b: 1, a: 1}
    - _EmissionColor: {r: 1, g: 1, b: 1, a: 1}
`;
}

export function createUnityMaterial(input: UnityMaterialInput) {
  const { files, maps, pixels, size, height = size, settings, urp } = input;
  const name = input.material.replace(/[^a-z0-9_-]/gi, '_');
  const root = `Assets/Texture Materials/${name}-${guid().slice(0, 8)}`;
  const assets: UnityAsset[] = [];
  const mapIds: Record<string, string> = {};
  function addTexture(map: NativeMaterialMap, bytes: Uint8Array) {
    const id = guid();
    assets.push({
      path: `${root}/${map.file}`,
      guid: id,
      bytes,
      meta: textureMetadata(id, map),
    });
    return id;
  }
  for (const map of maps) {
    const id = addTexture(map, files[map.file]);
    if (map.channel) mapIds[map.channel] ??= id;
    if (map.type === 'Normal · DirectX') mapIds.normalDX ??= id;
  }
  const colorAlpha = pixels.color.some(
    (value, index) => index % 4 === 3 && value < 255
  );
  const transparent = colorAlpha || Boolean(mapIds.opacity && pixels.opacity);
  if (pixels.opacity) {
    const color = new Uint8Array(pixels.color);
    for (let index = 0; index < color.length; index += 4)
      color[index + 3] = Math.round(
        (color[index + 3] * pixels.opacity[index]) / 255
      );
    mapIds.color = addTexture(
      {
        file: 'Unity_BaseColor_Opacity.png',
        channel: 'color',
        type: 'Base color with opacity',
      },
      rgbaTexture(size, height, color)
    );
  }
  const specular =
    Boolean(pixels.specular || pixels.specularLevel) &&
    (settings.metalness === 0 ||
      !pixels.metalness.some((value, index) => index % 4 === 0 && value > 0));
  const packedId = specular
    ? addTexture(
        {
          file: 'Unity_Specular_Smoothness.png',
          type: 'Specular and smoothness',
          channel: 'specular',
        },
        rgbaTexture(size, height, specularAndSmoothness(pixels, settings))
      )
    : addTexture(
        {
          file: 'Unity_Metallic_Smoothness.png',
          type: 'Metallic and smoothness',
        },
        rgbaTexture(size, height, metalAndSmoothness(pixels, settings))
      );
  const textures: Record<string, string> = {
    [specular ? '_SpecGlossMap' : '_MetallicGlossMap']: packedId,
  };
  const textureProperties: [string, string | undefined][] = [
    [urp ? '_BaseMap' : '_MainTex', mapIds.color],
    ['_BumpMap', mapIds.normal ?? mapIds.normalDX],
    ['_ParallaxMap', settings.displacement.scale ? mapIds.height : undefined],
    ['_OcclusionMap', mapIds.occlusion],
    ['_EmissionMap', mapIds.emission],
  ];
  for (const [property, id] of textureProperties) {
    if (id) textures[property] = id;
  }
  const materialId = guid();
  assets.push({
    path: `${root}/${name}.mat`,
    guid: materialId,
    bytes: strToU8(
      unityMaterialYaml(name, textures, settings, urp, transparent, specular)
    ),
    meta: `fileFormatVersion: 2\nguid: ${materialId}\nNativeFormatImporter:\n  mainObjectFileID: 2100000\n`,
  });
  for (const file of ['material.json', 'README.txt']) {
    const id = guid();
    assets.push({
      path: `${root}/${file}`,
      guid: id,
      bytes: files[file],
      meta: `fileFormatVersion: 2\nguid: ${id}\nTextScriptImporter:\n`,
    });
  }
  return createUnityPackage(assets);
}
