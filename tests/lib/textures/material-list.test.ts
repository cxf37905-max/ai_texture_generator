import { expect, it } from 'vitest';
import {
  distinctMaterialNames,
  groupMaterialNames,
  materialDisplayName,
  pickMaterialVariant,
} from '@/lib/textures/material-list';
import records from '@/lib/textures/catalog/materials.json';
import visualNames from '@/lib/textures/catalog/visual-names.json';
import { availableMaterialPresets } from '@/lib/textures/material-presets';
import { materialCategoryFor } from '@/lib/textures/material-category';

it('编号和大小写变体只保留第一个，保留原素材标识', () => {
  expect(
    distinctMaterialNames([
      { id: 'a', name: 'Brown planks · 02' },
      { id: 'b', name: 'Brown planks 07' },
      { id: 'c', name: 'brown planks 08' },
      { id: 'd', name: 'Oak wood' },
    ])
  ).toEqual([
    { id: 'a', name: 'Brown planks' },
    { id: 'd', name: 'Oak wood' },
  ]);
});

it('清理原作者紧连的编号，不会把不同花纹合并', () => {
  expect(materialDisplayName('Fabric005')).toBe('Fabric');
  expect(
    distinctMaterialNames([
      { name: 'Striped fabric 01' },
      { name: 'Checkered fabric 02' },
    ])
  ).toHaveLength(2);
});

it('数字、字母之间有空格或多重编号，也归入同一个材质', () => {
  const groups = groupMaterialNames([
    { id: 'a', name: 'Facade 018 C' },
    { id: 'b', name: 'Facade 019 A' },
    { id: 'c', name: 'Facade020B · 03' },
  ]);
  expect(groups).toEqual([
    {
      name: 'Facade',
      variants: [
        { id: 'a', name: 'Facade 018 C' },
        { id: 'b', name: 'Facade 019 A' },
        { id: 'c', name: 'Facade020B · 03' },
      ],
    },
  ]);
  expect(pickMaterialVariant(groups[0].variants, () => 0).id).toBe('a');
  expect(pickMaterialVariant(groups[0].variants, () => 0.999).id).toBe('c');
  expect(() => pickMaterialVariant([])).toThrow('no available variants');
});

it('整个目录分组后名字不重复、不带型号，原始款式一个也不丢', () => {
  const groups = groupMaterialNames(records);
  expect(new Set(groups.map(({ name }) => name.toLowerCase())).size).toBe(
    groups.length
  );
  expect(groups.flatMap(({ variants }) => variants)).toHaveLength(
    records.length
  );
  for (const { name } of groups) {
    expect(name).not.toMatch(/\d+\s*[a-z]?$/i);
    expect(materialDisplayName(name)).toBe(name);
  }
});

it('同一分类和风格的可选材质不再只靠英文单复数区分名字', () => {
  const known = new Set(
    availableMaterialPresets.map((preset) => preset.asset?.split('/')[0])
  );
  const labels = new Map<string, string>();
  const collisions: string[] = [];
  for (const material of records) {
    if (known.has(material.asset.slice('external-'.length))) continue;
    const name =
      (visualNames as Record<string, string>)[material.id] ?? material.name;
    const normalized = name
      .toLowerCase()
      .replace(
        /\b(rocks|stones|tiles|bricks|pebbles|planks|boards|panels)\b/g,
        (noun) => noun.slice(0, -1)
      );
    const category = materialCategoryFor(
      material.name,
      material.family,
      material.keywords
    );
    const key = `${category}:${material.direction}:${normalized}`;
    const previous = labels.get(key);
    if (previous) collisions.push(`${previous} / ${material.id}: ${name}`);
    labels.set(key, material.id);
  }
  expect(collisions).toEqual([]);
});
