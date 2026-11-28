import { strToU8 } from 'fflate';
import type { TextureResult } from './material-presets';
import type { MaterialRenderSettings } from './material-render-settings';
import { writePngRaster } from './png-raster';
import {
  anisotropyPixels,
  specularLevelInAlpha,
} from './surface-effect-pixels';
import { gltfTextureTransform } from './material-texture-mapping';

export function createUnrealMaterial(
  name: string,
  result: TextureResult,
  settings: MaterialRenderSettings
) {
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const bufferViews: {
    buffer: number;
    byteOffset: number;
    byteLength: number;
    target?: number;
  }[] = [];
  let byteLength = 0;
  function append(bytes: Uint8Array) {
    const index = bufferViews.length;
    bufferViews.push({
      buffer: 0,
      byteOffset: byteLength,
      byteLength: bytes.length,
    });
    parts.push(new Uint8Array(bytes));
    const padding = (4 - (bytes.length % 4)) % 4;
    if (padding) parts.push(new Uint8Array(padding));
    byteLength += bytes.length + padding;
    return index;
  }
  function floats(values: number[]) {
    const bytes = new Uint8Array(values.length * 4);
    const view = new DataView(bytes.buffer);
    values.forEach((value, index) => {
      view.setFloat32(index * 4, value, true);
    });
    const index = append(bytes);
    bufferViews[index].target = 34962;
    return index;
  }
  // 用一块有贴图坐标的样板承载材质，方便编辑器在导入时创建材质。
  const position = floats([
    -0.5, 0.5, 0, -0.5, -0.5, 0, 0.5, -0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5,
    0.5, 0,
  ]);
  const normal = floats([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]);
  const uv = floats([0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0]);
  const angle =
    ((settings.textureMapping?.rotationDegrees ?? 0) * Math.PI) / 180;
  const tangent = floats(
    Array.from({ length: 6 }, () => [
      Math.cos(angle),
      -Math.sin(angle),
      0,
      -1,
    ]).flat()
  );
  const images: { name: string; bufferView: number; mimeType: string }[] = [];
  const textures: { source: number }[] = [];
  function texture(label: string, pixels: Uint8ClampedArray | Uint8Array) {
    const { size, height = size } = result;
    if (pixels.length !== size * height * 4)
      throw new Error(`Invalid Unreal export texture dimensions for ${label}.`);
    const png = writePngRaster({
      width: size,
      height,
      channels: 4,
      bitDepth: 8,
      colorType: 6,
      pixels: new Uint8Array(pixels),
      chunks: [],
    });
    const index = images.length;
    images.push({
      name: label,
      bufferView: append(png),
      mimeType: 'image/png',
    });
    textures.push({ source: index });
    return {
      index,
      ...(settings.textureMapping && {
        extensions: {
          KHR_texture_transform: gltfTextureTransform(settings.textureMapping),
        },
      }),
    };
  }

  const { pixels } = result;
  const color = pixels.opacity ? pixels.color.slice() : pixels.color;
  const surface = new Uint8Array(pixels.roughness.length);
  for (let i = 0; i < surface.length; i += 4) {
    if (pixels.opacity)
      color[i + 3] = Math.round((color[i + 3] * pixels.opacity[i]) / 255);
    // glTF 规定绿通道为粗糙度，蓝通道为金属度，红通道可用于遮蔽。
    surface[i] = pixels.occlusion?.[i] ?? 255;
    surface[i + 1] = pixels.roughness[i];
    surface[i + 2] = pixels.metalness[i];
    surface[i + 3] = 255;
  }
  const baseColorTexture = texture('Base Color', color);
  const metallicRoughnessTexture = texture('Surface', surface);
  const normalTexture =
    !result.maps || result.maps.some((map) => map.channel === 'normal')
      ? texture('Normal', pixels.normal)
      : undefined;
  const transparent = color.some(
    (value, index) => index % 4 === 3 && value < 255
  );
  const extensions = {
    ...((pixels.specular || pixels.specularLevel) && {
      KHR_materials_specular: {
        ...(pixels.specular && {
          specularColorTexture: texture('Specular Color', pixels.specular),
        }),
        ...(pixels.specularLevel && {
          specularTexture: texture(
            'Specular Strength',
            specularLevelInAlpha(pixels.specularLevel)
          ),
        }),
      },
    }),
    ...(pixels.anisotropyStrength && {
      KHR_materials_anisotropy: {
        anisotropyStrength: 1,
        anisotropyTexture: texture(
          'Anisotropy',
          anisotropyPixels(pixels.anisotropyStrength, pixels.anisotropyRotation)
        ),
      },
    }),
    ...(settings.ior !== 1.5 && { KHR_materials_ior: { ior: settings.ior } }),
    ...(settings.transmission > 0 && {
      KHR_materials_transmission: { transmissionFactor: settings.transmission },
    }),
    ...(settings.transmission > 0 &&
      settings.thickness > 0 && {
        KHR_materials_volume: { thicknessFactor: settings.thickness },
      }),
  };
  const extensionsUsed = Object.keys(extensions);
  if (settings.textureMapping) extensionsUsed.push('KHR_texture_transform');
  const material = {
    name,
    pbrMetallicRoughness: {
      baseColorTexture,
      metallicRoughnessTexture,
      roughnessFactor: settings.roughness,
      metallicFactor: settings.metalness,
    },
    ...(normalTexture && {
      normalTexture: { ...normalTexture, scale: settings.normalStrength },
    }),
    ...(pixels.occlusion && { occlusionTexture: metallicRoughnessTexture }),
    ...(transparent && { alphaMode: 'BLEND' }),
    ...(extensionsUsed.length > 0 && { extensions }),
    ...(pixels.emission && {
      emissiveTexture: texture('Emission', pixels.emission),
      emissiveFactor: [1, 1, 1],
    }),
  };

  const json = strToU8(
    JSON.stringify({
      asset: { version: '2.0' },
      ...(extensionsUsed.length > 0 && { extensionsUsed }),
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes: [{ mesh: 0 }],
      meshes: [
        {
          name: 'Material Sample',
          primitives: [
            {
              attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2, TANGENT: 3 },
              material: 0,
            },
          ],
        },
      ],
      accessors: [
        {
          bufferView: position,
          componentType: 5126,
          count: 6,
          type: 'VEC3',
          min: [-0.5, -0.5, 0],
          max: [0.5, 0.5, 0],
        },
        { bufferView: normal, componentType: 5126, count: 6, type: 'VEC3' },
        { bufferView: uv, componentType: 5126, count: 6, type: 'VEC2' },
        { bufferView: tangent, componentType: 5126, count: 6, type: 'VEC4' },
      ],
      buffers: [{ byteLength }],
      bufferViews,
      images,
      textures,
      materials: [material],
    })
  );
  const jsonLength = Math.ceil(json.length / 4) * 4;
  const header = new Uint8Array(20 + jsonLength + 8);
  const view = new DataView(header.buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, header.length + byteLength, true);
  view.setUint32(12, jsonLength, true);
  view.setUint32(16, 0x4e4f534a, true);
  header.fill(32, 20, 20 + jsonLength);
  header.set(json, 20);
  view.setUint32(20 + jsonLength, byteLength, true);
  view.setUint32(24 + jsonLength, 0x004e4942, true);
  return new Blob([header, ...parts], { type: 'model/gltf-binary' });
}
