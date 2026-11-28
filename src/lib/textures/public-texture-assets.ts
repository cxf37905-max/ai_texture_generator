import preparedModels from './catalog/prepared-models.json';

const allowed = new Set([
  ...Object.values(preparedModels).flatMap(({ current, original }) => [
    current.file,
    original.file,
  ]),
  ...Object.keys(preparedModels)
    .filter((asset) => !['plane', 'sphere'].includes(asset))
    .map((asset) => `showcase/v1-${asset}.glb`),
  ...[
    'AmbientOcclusion',
    'Color',
    'Displacement',
    'NormalDX',
    'NormalGL',
    'Roughness',
  ].map((channel) => `default-oak/4f6b8aeb/WoodFloor051_2K-PNG_${channel}.png`),
  'default-oak/4f6b8aeb/WoodFloor051.png',
]);

// 公共预览只允许这些固定文件，绝不开放用户生成目录或任意桶路径。
export function publicTextureAssetKey(path: string) {
  return allowed.has(path) ? `materials/${path}` : null;
}
