import type { MaterialRenderSettings } from './material-render-settings';
import type { NativeMaterialMap } from './unity-material-file';

export function createUnrealMaterialX(
  maps: NativeMaterialMap[],
  settings: MaterialRenderSettings,
  colorAlpha: boolean
) {
  const nodes: string[] = [];
  const input = (
    name: string,
    type: string,
    value: string | number,
    linked = false
  ) =>
    `<input name="${name}" type="${type}" ${linked ? 'nodename' : 'value'}="${value}" />`;
  const node = (
    category: string,
    name: string,
    type: string,
    ...inputs: string[]
  ) => {
    nodes.push(
      `<${category} name="${name}" type="${type}">${inputs.join('')}</${category}>`
    );
    return name;
  };
  const mapping = settings.textureMapping;
  let coordinates: string | undefined;
  if (mapping) {
    const uv = node('texcoord', 'UV', 'vector2', input('index', 'integer', 0));
    const scale = node(
      'multiply',
      'PatternScale',
      'vector2',
      input('in1', 'vector2', uv, true),
      input('in2', 'vector2', mapping.scale.join(', '))
    );
    const rotation = node(
      'rotate2d',
      'PatternRotation',
      'vector2',
      input('in', 'vector2', scale, true),
      input('amount', 'float', mapping.rotationDegrees)
    );
    coordinates = node(
      'add',
      'PatternOffset',
      'vector2',
      input('in1', 'vector2', rotation, true),
      input('in2', 'vector2', mapping.offset.join(', '))
    );
  }
  const image = (
    channel: NonNullable<NativeMaterialMap['channel']> | 'smoothness',
    name: string,
    type: string,
    srgb = false
  ) => {
    const file = maps.find((map) =>
      channel === 'smoothness'
        ? map.type === 'Smoothness'
        : map.channel === channel
    )?.file;
    if (!file) return undefined;
    // 导出文件名由打包器生成，只允许同目录下的普通文件名。
    if (!/^[\w.-]+$/.test(file))
      throw new Error(`Invalid MaterialX texture filename: ${file}`);
    return node(
      'image',
      name,
      type,
      `<input name="file" type="filename" value="${file}"${srgb ? ' colorspace="srgb_texture"' : ''} />`,
      ...(coordinates ? [input('texcoord', 'vector2', coordinates, true)] : [])
    );
  };
  const weighted = (
    name: string,
    texture: string | undefined,
    value: number
  ) =>
    texture
      ? node(
          'multiply',
          name,
          'float',
          input('in1', 'float', texture, true),
          input('in2', 'float', value)
        )
      : undefined;
  const color = image(
    'color',
    'ColorMap',
    colorAlpha ? 'color4' : 'color3',
    true
  );
  const baseColor =
    color && colorAlpha
      ? node(
          'convert',
          'ColorRGB',
          'color3',
          input('in', 'color4', color, true)
        )
      : color;
  const alpha =
    color && colorAlpha
      ? node(
          'extract',
          'ColorAlpha',
          'float',
          input('in', 'color4', color, true),
          input('index', 'integer', 3)
        )
      : undefined;
  const opacity = image('opacity', 'OpacityMap', 'float');
  const coverage =
    alpha && opacity
      ? node(
          'multiply',
          'Coverage',
          'float',
          input('in1', 'float', alpha, true),
          input('in2', 'float', opacity, true)
        )
      : (alpha ?? opacity);
  const opacityColor =
    coverage &&
    node(
      'convert',
      'OpacityRGB',
      'color3',
      input('in', 'float', coverage, true)
    );
  const roughnessMap = image('roughness', 'RoughnessMap', 'float');
  const smoothness =
    !roughnessMap && image('smoothness', 'SmoothnessMap', 'float');
  const roughness = weighted(
    'SurfaceRoughness',
    roughnessMap ??
      (smoothness
        ? node(
            'subtract',
            'RoughnessFromSmoothness',
            'float',
            input('in1', 'float', 1),
            input('in2', 'float', smoothness, true)
          )
        : undefined),
    settings.roughness
  );
  const metalness = weighted(
    'SurfaceMetalness',
    image('metalness', 'MetalnessMap', 'float'),
    settings.metalness
  );
  const normalMap = image('normal', 'NormalMap', 'vector3');
  let orientedNormal = normalMap;
  if (normalMap && mapping?.rotationDegrees) {
    const centered = node(
      'subtract',
      'CenteredNormal',
      'vector3',
      input('in1', 'vector3', normalMap, true),
      input('in2', 'vector3', '0.5, 0.5, 0.5')
    );
    const rotated = node(
      'rotate3d',
      'RotatedNormal',
      'vector3',
      input('in', 'vector3', centered, true),
      input('axis', 'vector3', '0, 0, 1'),
      input('amount', 'float', -mapping.rotationDegrees)
    );
    orientedNormal = node(
      'add',
      'OrientedNormal',
      'vector3',
      input('in1', 'vector3', rotated, true),
      input('in2', 'vector3', '0.5, 0.5, 0.5')
    );
  }
  const normal =
    orientedNormal &&
    node(
      'normalmap',
      'SurfaceNormal',
      'vector3',
      input('in', 'vector3', orientedNormal, true),
      input('scale', 'float', settings.normalStrength)
    );
  const emission = image('emission', 'EmissionMap', 'color3', true);
  const specular = image('specularLevel', 'SpecularStrengthMap', 'float');
  const specularColor = image('specular', 'SpecularColorMap', 'color3', true);
  const anisotropy = image('anisotropyStrength', 'AnisotropyMap', 'float');
  const rotation = image(
    'anisotropyRotation',
    'AnisotropyRotationMap',
    'float'
  );
  const scatterMap =
    image('scattering', 'ScatteringMap', 'float') ??
    image('translucency', 'TranslucencyMap', 'float');
  const scatter = weighted(
    'SurfaceScattering',
    scatterMap,
    settings.scatteringStrength ?? 1
  );
  const height =
    settings.displacement.scale !== 0 && image('height', 'HeightMap', 'float');
  const offset =
    height &&
    node(
      'subtract',
      'CenteredHeight',
      'float',
      input('in1', 'float', height, true),
      input('in2', 'float', settings.displacement.midlevel)
    );
  const displacement =
    offset &&
    node(
      'displacement',
      'SurfaceDisplacement',
      'displacementshader',
      input('displacement', 'float', offset, true),
      input('scale', 'float', settings.displacement.scale)
    );
  const surface = node(
    'standard_surface',
    'Surface',
    'surfaceshader',
    baseColor ? input('base_color', 'color3', baseColor, true) : '',
    input(
      'specular_roughness',
      'float',
      roughness ?? settings.roughness,
      Boolean(roughness)
    ),
    input(
      'metalness',
      'float',
      metalness ?? settings.metalness,
      Boolean(metalness)
    ),
    input('specular_IOR', 'float', settings.ior),
    specular ? input('specular', 'float', specular, true) : '',
    specularColor ? input('specular_color', 'color3', specularColor, true) : '',
    anisotropy ? input('specular_anisotropy', 'float', anisotropy, true) : '',
    rotation ? input('specular_rotation', 'float', rotation, true) : '',
    input('transmission', 'float', settings.transmission),
    normal ? input('normal', 'vector3', normal, true) : '',
    opacityColor ? input('opacity', 'color3', opacityColor, true) : '',
    emission
      ? input('emission', 'float', 1) +
          input('emission_color', 'color3', emission, true)
      : '',
    scatter
      ? settings.scatteringInput === 'scale'
        ? input('subsurface', 'float', 1) +
          input('subsurface_scale', 'float', scatter, true)
        : input('subsurface', 'float', scatter, true)
      : ''
  );
  node(
    'surfacematerial',
    'TextureMaterial',
    'material',
    input('surfaceshader', 'surfaceshader', surface, true),
    displacement
      ? input('displacementshader', 'displacementshader', displacement, true)
      : ''
  );
  return `<?xml version="1.0"?>\n<materialx version="1.38">\n${nodes.join('\n')}\n</materialx>\n`;
}
