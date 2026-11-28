import { strFromU8, strToU8, zipSync } from 'fflate';
import {
  defaultMaterialSettings,
  type MaterialSettings,
  type TextureExportTarget,
  type TextureResult,
} from './material-presets';
import { hardcodedMetalPixels } from './hardcoded-metal';
import { materialRenderSettings } from './material-render-settings';
import { writePngRaster } from './png-raster';
import type { NativeMaterialMap } from './unity-material-file';
import { hasColorAdjustments } from './material-color-adjustments';
import { materialImageExportSettings } from './material-image-export-settings';
import { materialTextureMapping } from './material-texture-mapping';

const knownMapLabels = new Set([
  'Normal · DirectX',
  'Normal · OpenGL',
  'Smoothness',
  'Packed surface maps',
  'Diffuse roughness',
  'Bump',
  'Porosity · wet surfaces',
  'Region mask',
  'Reference image',
]);

export function hasMaterialAdjustments(settings: MaterialSettings) {
  const original = defaultMaterialSettings(settings.material);
  return (
    hasColorAdjustments(settings) ||
    (settings.detailStrength ?? 1) !== 1 ||
    settings.roughness !== original.roughness ||
    (settings.roughnessAdjustment ?? 0) !== 0 ||
    settings.relief !== original.relief ||
    settings.repeats !== 1 ||
    settings.rotation !== 0 ||
    settings.seed !== 0
  );
}

function prepareTextureExport(
  result: TextureResult,
  settings: MaterialSettings,
  target: TextureExportTarget
) {
  if (!result.maps?.length || !result.originalFiles)
    throw new Error(
      'The complete material source files are unavailable. Please generate the material again.'
    );
  const adjusted =
    result.original === undefined
      ? hasMaterialAdjustments(materialImageExportSettings(settings))
      : !result.original;
  const baseline = defaultMaterialSettings(settings.material);
  const renderSettings = {
    ...(result.renderSettings ??
      materialRenderSettings(
        settings.material,
        settings.relief,
        result.authorSettings,
        Boolean(result.pixels.hardcodedMetal) ||
          result.maps.some((map) => map.channel === 'metalness')
      )),
    textureMapping: materialTextureMapping(
      settings,
      result.size,
      result.height ?? result.size
    ),
  };
  const adjustments = {
    bakedIntoImages: adjusted,
    reapplyToImportedImages: false,
    imageAdjustments: [
      'tint',
      'tintStrength',
      'brightness',
      'saturation',
      'surfaceDetail',
      'roughness',
    ],
    materialOnlyAdjustments: [
      'repeats',
      'rotationDegrees',
      'variationSeed',
      'reliefMultiplier',
    ],
    values: {
      tint: settings.tint,
      tintStrength: settings.tintStrength,
      brightness: settings.brightness ?? 0,
      saturation: settings.saturation ?? 1,
      surfaceDetail: settings.detailStrength ?? 1,
      roughness: settings.roughness,
      roughnessAdjustment: settings.roughnessAdjustment ?? 0,
      reliefPercent: settings.relief * 100,
      reliefMultiplier: baseline.relief
        ? settings.relief / baseline.relief
        : settings.relief,
      repeats: settings.repeats,
      rotationDegrees: settings.rotation,
      variationSeed: settings.seed,
    },
  };
  const files: Record<string, Uint8Array> = {};
  const exported: (NativeMaterialMap & { adjusted: boolean })[] = [];
  for (const [index, map] of result.maps.entries()) {
    const bytes: Uint8Array | undefined = result.originalFiles[map.filename];
    if (!bytes)
      throw new Error(`Missing original material image: ${map.filename}`);
    const extension = map.filename.split('.').at(-1)?.toLowerCase();
    if (!extension)
      throw new Error(
        `The original texture has no file extension: ${map.filename}.`
      );
    const label =
      map.channel ??
      (map.label.startsWith('Normal · DirectX')
        ? 'NormalDX'
        : `Map${index + 1}`);
    const filename = `Texture_${String(index + 1).padStart(2, '0')}_${label}.${extension}`;
    files[filename] = bytes;
    exported.push({
      file: filename,
      type: knownMapLabels.has(map.label)
        ? map.label
        : (map.channel ?? `Map ${index + 1}`),
      channel: map.channel,
      adjusted: map.adjusted ?? false,
    });
  }
  const {
    displacement,
    normalStrength,
    roughness,
    metalness,
    ior,
    transmission,
  } = renderSettings;
  const { authorSettings } = result;
  const parameterSources = {
    displacement: {
      scale:
        settings.relief === 0
          ? 'user'
          : authorSettings?.displacement ||
              authorSettings?.usesDisplacement === false
            ? 'author'
            : 'website',
      midlevel: authorSettings?.displacement ? 'author' : 'website',
    },
    normalStrength:
      authorSettings?.normalStrength === undefined ? 'website' : 'author',
    roughness: authorSettings?.roughness === undefined ? 'website' : 'author',
    metalness: authorSettings?.metalness === undefined ? 'website' : 'author',
    ior: authorSettings?.ior === undefined ? 'website' : 'author',
    transmission:
      authorSettings?.transmission === undefined ? 'website' : 'author',
    thickness: 'website',
    ...(authorSettings?.scatteringStrength !== undefined && {
      scatteringStrength: 'author',
    }),
  };
  files['README.txt'] = strToU8(
    [
      'Texture material',
      ...(target === 'blender'
        ? [
            'Extract this ZIP and open Texture-Material.blend. The separate images also include maps that the Blender template does not connect.',
          ]
        : target === 'unreal'
          ? [
              'Extract this ZIP. Import Texture-Material.glb for the sample mesh and material. For the material with height and scattering connections, import Texture-Material.mtlx through Interchange MaterialX and keep the texture files beside it. Visible displacement depends on the project and mesh settings.',
            ]
          : []),
      `Resolution: ${result.size} x ${result.height ?? result.size} pixels`,
      '',
      'Included maps',
      ...exported.map(
        (map) =>
          `- ${map.file} — ${map.type}${map.adjusted ? ' (adjusted)' : ''}`
      ),
      '',
      'Connect the maps to a material',
      'Use the same UV coordinates for all maps. Pattern scale, rotation and offset are material settings, not changes to the images. Image resolution and the original tile are preserved.',
      `Texture mapping (bottom-left UV origin): scale ${renderSettings.textureMapping.scale.join(', ')}, rotate ${renderSettings.textureMapping.rotationDegrees} degrees counter-clockwise around the origin, then offset ${renderSettings.textureMapping.offset.join(', ')}. See renderSettings.textureMapping in material.json.`,
      'Color, brightness, saturation, roughness and surface-detail changes are included in the corresponding prepared images when those maps exist. Do not apply these image adjustments again.',
      'Base color and emission: read as sRGB. Normal, height, roughness, metalness, occlusion and opacity: read as non-color data.',
      `Normal: use one normal map. Blender uses OpenGL (+Y); Unreal uses DirectX (-Y) for manually imported textures. If only the opposite convention is available, flip the green channel once. Normal strength: ${normalStrength}.`,
      `Roughness: connect the roughness map and multiply by ${roughness}. If using a smoothness map instead, invert it first.`,
      `Metalness: connect the metalness map and multiply by ${metalness}. If no map is included, use ${metalness} as the constant.`,
      `Height: connect to a displacement input. Midlevel: ${displacement.midlevel}. Scale: ${displacement.scale} in preview scene units. In Blender, use a Displacement node and connect it to Material Output > Displacement. True displacement requires a renderer and mesh that support it.`,
      'Shape depth is stored in the material settings. The height image keeps its original height signal; do not apply the depth multiplier twice.',
      `IOR: ${ior}. Transmission weight: ${transmission}.`,
      'Connect occlusion, opacity and emission only when those maps are present and the shader supports them.',
      '',
      'Use the material settings above or renderSettings in material.json. The adjustment history records both image edits and material settings; only image edits must not be applied a second time.',
      'authorSettings lists the numeric values read from the source. parameterSources explains where each current value comes from.',
      'Rectangular maps are center-cropped without stretching. Smaller images are not enlarged. Lighting and object scale affect the final look.',
      '',
    ].join('\n')
  );
  files['material.json'] = strToU8(
    JSON.stringify(
      {
        resolution: result.size,
        imageDimensions: {
          width: result.size,
          height: result.height ?? result.size,
        },
        target,
        maps: exported,
        renderSettings,
        authorSettings: authorSettings ?? {},
        parameterSources,
        adjustments,
      },
      null,
      2
    )
  );
  return { files, maps: exported, renderSettings };
}

export async function createTextureArchive(
  result: TextureResult,
  settings: MaterialSettings,
  target: TextureExportTarget
) {
  const { files } = prepareTextureExport(result, settings, target);
  return textureZip(files);
}

function textureZip(files: Record<string, Uint8Array>) {
  return new Blob([new Uint8Array(zipSync(files, { level: 0 }))], {
    type: 'application/zip',
  });
}

function metalnessPng(size: number, height: number, pixels: Uint8ClampedArray) {
  return writePngRaster({
    width: size,
    height,
    channels: 4,
    bitDepth: 8,
    colorType: 6,
    pixels: new Uint8Array(pixels),
    chunks: [],
  });
}

export async function createMaterialDownload(
  result: TextureResult,
  settings: MaterialSettings,
  target: TextureExportTarget
) {
  if (target === 'textures')
    return createTextureArchive(result, settings, target);
  const { files, maps, renderSettings } = prepareTextureExport(
    result,
    settings,
    target
  );
  const { pixels } = result;
  const decodedMetal =
    pixels.hardcodedMetal && !maps.some((map) => map.channel === 'metalness')
      ? hardcodedMetalPixels(pixels.hardcodedMetal, pixels.color)
      : undefined;
  const name = 'Texture Material';
  if (target === 'unreal') {
    const { createUnrealMaterial } = await import('./unreal-material-file');
    const { createUnrealMaterialX } = await import('./unreal-materialx');
    const material = createUnrealMaterial(
      name,
      decodedMetal
        ? {
            ...result,
            pixels: { ...pixels, metalness: decodedMetal.metalness },
          }
        : result,
      renderSettings
    );
    files['Texture-Material.glb'] = new Uint8Array(
      await material.arrayBuffer()
    );
    if (decodedMetal) {
      const file = 'Unreal_Metalness.png';
      files[file] = metalnessPng(
        result.size,
        result.height ?? result.size,
        decodedMetal.metalness
      );
      maps.push({
        file,
        type: 'Metalness',
        channel: 'metalness',
        adjusted: false,
      });
    }
    files['Texture-Material.mtlx'] = strToU8(
      createUnrealMaterialX(
        maps,
        renderSettings,
        pixels.color.some((value, index) => index % 4 === 3 && value < 255)
      )
    );
    return textureZip(files);
  }
  if (target === 'blender') {
    const { createBlenderMaterial } = await import('./blender-material-file');
    const images: Record<string, { file: string; bytes: Uint8Array }> = {};
    for (const map of maps) {
      const channel =
        map.channel ??
        (map.type === 'Normal · DirectX'
          ? 'normalDX'
          : map.type === 'Smoothness'
            ? 'smoothness'
            : undefined);
      if (channel) {
        const slot =
          channel === 'scattering' && renderSettings.scatteringInput === 'scale'
            ? 'scatteringScaleMap'
            : channel;
        images[slot] ??= { file: map.file, bytes: files[map.file] };
      }
    }
    if (decodedMetal) {
      images.metalness = {
        file: 'Blender_Metalness.png',
        bytes: metalnessPng(
          result.size,
          result.height ?? result.size,
          decodedMetal.metalness
        ),
      };
    }
    const material = await createBlenderMaterial(images, renderSettings, name);
    files['Texture-Material.blend'] = new Uint8Array(
      await material.arrayBuffer()
    );
    return textureZip(files);
  }
  const { createUnityMaterial } = await import('./unity-material-file');
  files['README.txt'] = strToU8(
    strFromU8(files['README.txt']) +
      `\n\nImport this package using Assets > Import Package > Custom Package. Drag the included material onto a model with UVs.\n\nProject type: ${target === 'unity-urp' ? 'Universal Render Pipeline (URP)' : 'Built-in Render Pipeline'}.\n\nTiling and offset are assigned to the material. The standard shader does not have a texture-rotation input. Rotation (${settings.rotation} degrees) is recorded in material.json; to reproduce it, use UV mapping or a shader that supports rotation. Rotation is not baked into the images.\n\nHeight is connected as parallax, which adds depth without changing the outline of the mesh. Extra source maps are included even where the selected shader has no corresponding input.\n`
  );
  return createUnityMaterial({
    material: name,
    files,
    maps,
    pixels: decodedMetal
      ? { ...pixels, metalness: decodedMetal.metalness }
      : pixels,
    size: result.size,
    height: result.height,
    settings: renderSettings,
    urp: target === 'unity-urp',
  });
}
