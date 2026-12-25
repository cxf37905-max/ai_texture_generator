import type { TextureSurfacePixels } from './material-presets';

export type TextureDimensions = { width: number; height: number };
export type TextureChannelDimensions = Partial<
  Record<keyof TextureSurfacePixels, TextureDimensions>
>;

export interface SourceMaterialFile {
  name: string;
  url: string;
  directUrl?: string;
}

export interface MaterialMapPreview {
  id: string;
  label: string;
  filename: string;
  channel?: keyof TextureSurfacePixels;
  adjusted?: boolean;
  dimensions?: TextureDimensions;
  image: Blob;
}

export interface SourceMaterial {
  size: number;
  height?: number;
  authorSettings?: import('./author-material-settings').AuthorMaterialSettings;
  pixels: Pick<TextureSurfacePixels, 'color'> & Partial<TextureSurfacePixels>;
  channelDimensions?: TextureChannelDimensions;
  precisionHeight?: Float32Array;
  files: Record<string, Uint8Array>;
  maps: MaterialMapPreview[];
}

export function identifyMaterialMap(filename: string) {
  const choices: [RegExp, string, keyof TextureSurfacePixels | undefined][] = [
    [/normaldx|normaldirectx|nordx/, 'Normal · DirectX', undefined],
    [/normal|norgl/, 'Normal · OpenGL', 'normal'],
    [/roughao|arm$|mearm/, 'Packed surface maps', undefined],
    [/ambientocclusion|ao$|occlusion$/, 'Ambient occlusion', 'occlusion'],
    [/roughdiff$|diffuseroughness$/, 'Diffuse roughness', undefined],
    [/basecolou?r|albedo|diffuse|diff$|colou?r$|col$/, 'Base color', 'color'],
    [/roughness|rough$/, 'Roughness', 'roughness'],
    [/displacement|disp\d*$|hgt|height/, 'Height', 'height'],
    [/metallic|metalness|metal$/, 'Metalness', 'metalness'],
    [/opacity|alpha$|transparency$/, 'Opacity', 'opacity'],
    [/emiss/, 'Emission', 'emission'],
    [/smooth|gloss/, 'Smoothness', undefined],
    [/anisotropyrotation/, 'Anisotropy rotation', 'anisotropyRotation'],
    [/anisotropystrength/, 'Anisotropy strength', 'anisotropyStrength'],
    [/scattering|subsurface|sss$/, 'Scattering', 'scattering'],
    [/transluc/, 'Translucency', 'translucency'],
    [/specior/, 'Specular IOR level', 'specularLevel'],
    [/specular|spec$|f0$/, 'Specular reflectance', 'specular'],
    [/bump/, 'Bump', undefined],
    [/^hcm$/, 'Metal type', 'hardcodedMetal'],
    [/porosity/, 'Porosity · wet surfaces', undefined],
    [/mask$/, 'Region mask', undefined],
    [/ref$/, 'Reference image', undefined],
  ];
  const stem = filename.replace(/\.[^.]+$/, '').replace(/_\d+k$/i, '');
  const normalized = stem.toLowerCase().replace(/[^a-z0-9]/g, '');
  const match = choices.find(([pattern]) => pattern.test(normalized));
  return {
    label: match?.[1] ?? stem.replaceAll('_', ' '),
    channel: match?.[2],
  };
}

export function sourceImageFilename(name: string) {
  return /\.(?:png|jpe?g|webp|exr|tiff?|bmp|ktx2?)$/i.test(name);
}
