import type { MaterialMapPreview } from './source-material-maps';

// 同名区域图在不同的作者工程里接法不同。只收录核对过的连接。
const opacityMasks = new Set(['hessian_230', 'hessian_380', 'rough_linen']);
const scatteringMasks = new Set([
  'grass_concrete_pavement',
  'grassy_cobblestone',
  'leafy_grass',
  'patterned_concrete_pavers_02',
  'sparse_grass',
]);
const packedOcclusionAssets = new Set([
  'ph_cobblestone_01',
  'ph_cobblestone_floor_001',
]);
const specularLevelAssets = new Set(['rocky_terrain_02', 'rocky_terrain_03']);

export function previewMapsWithPackedOcclusion(
  asset: string,
  maps: MaterialMapPreview[]
) {
  if (
    !packedOcclusionAssets.has(asset.replace(/^external-/, '')) ||
    maps.some((map) => map.channel === 'occlusion')
  )
    return maps;
  const packed = maps.find((map) =>
    /_arm(?:_\d+k)?\.[^.]+$/i.test(map.filename)
  );
  // Three.js 的遮蔽入口直接读取红色通道，不需要拆图或生成新文件。
  return packed
    ? maps.map((map) =>
        map === packed ? { ...map, channel: 'occlusion' as const } : map
      )
    : maps;
}

export function authorMapRole(asset: string, filename: string) {
  const material = /^ph_(.+)$/.exec(asset.replace(/^external-/, ''))?.[1];
  if (!material) return undefined;
  if (/_spec(?:_\d+k)?\.[^.]+$/i.test(filename)) {
    if (specularLevelAssets.has(material)) return 'specularLevel';
    if (material === 'brown_mud_03') return 'roughness';
  }
  if (!/_mask(?:_\d+k)?\.[^.]+$/i.test(filename)) return undefined;
  if (opacityMasks.has(material)) return 'opacity';
  if (scatteringMasks.has(material)) return 'scattering';
  return undefined;
}

export function authorScatteringSettings(asset: string) {
  const material = /^ph_(.+)$/.exec(asset.replace(/^external-/, ''))?.[1];
  if (!material || !scatteringMasks.has(material)) return undefined;
  return {
    scatteringStrength: 0.5,
    ...(material === 'sparse_grass' && { scatteringInput: 'scale' as const }),
  };
}
