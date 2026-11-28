import { expect, it } from 'vitest';
import { sortCommonMaterials } from '@/lib/textures/material-common-order';
import { groupMaterialOptions } from '@/lib/textures/material-library-options';
import type { MaterialCategory } from '@/lib/textures/material-categories';
import type { MaterialLibraryOption } from '@/lib/textures/material-library-options';

function options(
  category: MaterialCategory,
  names: string[]
): MaterialLibraryOption[] {
  return names.map((label, index) => ({
    value: `external:sort_${category}_${index}`,
    label,
    category,
    group: 'Realistic',
    keywords: [`source-${index}`],
  }));
}

it('建材先展示石砖、红砖、瓷砖、水泥和灰泥，吸音泡沫和视觉幻象靠后', () => {
  const input = options('building', [
    'Acoustic panel foam pyramid tiles',
    '3D illusion marble tiles',
    'White plaster',
    'Red bricks',
    'Gray stone bricks',
    'White ceramic tiles',
    'Plain concrete',
  ]);
  expect(
    sortCommonMaterials(input)
      .slice(0, 5)
      .map(({ label }) => label)
  ).toEqual([
    'Gray stone bricks',
    'Red bricks',
    'White ceramic tiles',
    'Plain concrete',
    'White plaster',
  ]);
});

it('先展示不同常见类型的代表款，后续仍把同类款式放在一起', () => {
  const input = options('building', [
    ...Array.from({ length: 50 }, (_, index) => `Red brick variant ${index}`),
    'Plain concrete',
    'White ceramic tiles',
    'Sandstone blocks',
  ]);
  const sorted = sortCommonMaterials(input);
  expect(sorted.slice(0, 4).map(({ label }) => label)).toEqual([
    'Sandstone blocks',
    'Red brick variant 0',
    'White ceramic tiles',
    'Plain concrete',
  ]);
  expect(
    sorted.slice(4).every(({ label }) => label.startsWith('Red brick'))
  ).toBe(true);
  expect(sorted).toHaveLength(input.length);
});

it('原样、清楚的基础款排在磨损、苔藓、破损等特殊款式之前', () => {
  expect(
    sortCommonMaterials(
      options('building', [
        'Weathered mossy cracked red bricks',
        'Red bricks',
        'Chipped red bricks',
      ])
    ).map(({ label }) => label)
  ).toEqual([
    'Red bricks',
    'Chipped red bricks',
    'Weathered mossy cracked red bricks',
  ]);
});

it.each([
  ['metal', 'Steel', 'Acoustic metal panel'],
  ['fabric', 'Blue cotton', 'Basket weave'],
  ['wood', 'Wooden planks', 'Decorative cork'],
  ['leather', 'Brown leather', 'Embossed crocodile leather'],
  ['stone', 'White marble', 'Agate crystal'],
  ['terrain', 'Brown soil', 'Grass generator'],
  ['plastic', 'Black plastic', 'Acoustic foam'],
  ['paper', 'White paper', 'Scuffed corrugated cardboard'],
  ['glass', 'Clear glass', 'Vintage patterned glass'],
  ['organic', 'Skin human', 'Apple skin'],
  ['other', 'Beige rope', 'Bacteria'],
] as const)('%s 分类把熟悉的基础材料排在前面', (category, common, unusual) => {
  expect(
    sortCommonMaterials(options(category, [unusual, common]))[0].label
  ).toBe(common);
});

it('名称中的铜色等形容词不能把不相关的石材推到金属代表款中', () => {
  const sorted = sortCommonMaterials(
    options('metal', [
      'Olive-bronze marble',
      'Brass plate',
      'Aluminum',
      'Steel',
      'Copper',
    ])
  );
  expect(sorted.slice(0, 4).map(({ label }) => label)).toEqual([
    'Steel',
    'Aluminum',
    'Copper',
    'Brass plate',
  ]);
});

it('排序稳定，所有原始标识、名称和资料保持原样', () => {
  const input = options('terrain', [
    'Snow',
    'Aerial asphalt',
    'Brown soil',
    'Gravel',
  ]);
  const original = structuredClone(input);
  const first = sortCommonMaterials(input);
  expect(input).toEqual(original);
  expect(sortCommonMaterials(input)).toEqual(first);
  expect(new Set(first.map(({ value }) => value))).toEqual(
    new Set(input.map(({ value }) => value))
  );
  for (const material of input) expect(first).toContain(material);
});

it('只把指定的四款建材后移，其他石砖和瓷砖仍可优先展示', () => {
  const input = options('building', [
    'Sandstone bricks',
    'Brick',
    'Porcelain',
    'Plaster',
    'Gray stone bricks',
    'White ceramic tiles',
    'Plain concrete',
  ]);
  const deferred = [
    'external:ph_white_sandstone_bricks_03',
    'external:ph_brick_4',
    'external:gl_Porcelain_001',
    'plaster',
  ] as const;
  deferred.forEach((value, index) => {
    input[index].value = value;
  });
  const sorted = sortCommonMaterials(input);
  expect(sorted.slice(0, 3).map(({ label }) => label)).toEqual([
    'Gray stone bricks',
    'White ceramic tiles',
    'Plain concrete',
  ]);
  expect(new Set(sorted.slice(3).map(({ value }) => value))).toEqual(
    new Set(deferred)
  );
});

it('石材各类交错展示，不让几十款大理石挤满列表开头', () => {
  const input = options('stone', [
    ...Array.from({ length: 40 }, (_, index) => `White marble ${index}`),
    ...Array.from({ length: 8 }, (_, index) => `Gray granite ${index}`),
    ...Array.from({ length: 8 }, (_, index) => `Red sandstone ${index}`),
    'Cream limestone',
    'Black slate',
    'Cream travertine',
    'Rough rock',
    'Agate crystal',
  ]);
  const sorted = sortCommonMaterials(input);
  expect(sorted.slice(0, 8).map(({ label }) => label)).toEqual([
    'White marble 0',
    'Gray granite 0',
    'Red sandstone 0',
    'Cream limestone',
    'Black slate',
    'Cream travertine',
    'Rough rock',
    'Agate crystal',
  ]);
  expect(sorted.slice(8, 11).map(({ label }) => label)).toEqual([
    'White marble 1',
    'Gray granite 1',
    'Red sandstone 1',
  ]);
  expect(sortCommonMaterials(input)).toEqual(sorted);
  expect(new Set(sorted.map(({ value }) => value))).toEqual(
    new Set(input.map(({ value }) => value))
  );
});

it('保留分类、风格顺序，同名款式的集合与搜索词也不会被排序改变', () => {
  const brick = options('building', ['Red bricks', 'Red bricks']);
  const rare = options('building', ['Acoustic foam tiles'])[0];
  rare.value = 'external:sort_rare';
  const fantasy = {
    ...brick[0],
    value: 'external:sort_fantasy' as const,
    group: 'Stylized Fantasy',
  };
  const wood = options('wood', ['Wooden planks'])[0];
  const sorted = groupMaterialOptions([fantasy, rare, ...brick, wood]);
  expect(sorted.map(({ category, group }) => `${category}:${group}`)).toEqual([
    'wood:Realistic',
    'building:Realistic',
    'building:Realistic',
    'building:Stylized Fantasy',
  ]);
  const red = sorted.find(
    ({ label, group }) => label === 'Red bricks' && group === 'Realistic'
  );
  expect(red?.variants).toEqual(brick.map(({ value }) => value));
  expect(red?.keywords).toEqual(['source-0', 'source-1']);
});
