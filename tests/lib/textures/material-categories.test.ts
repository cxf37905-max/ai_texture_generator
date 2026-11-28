import { materialCategories } from '@/lib/textures/material-categories';
import { materialCategoryFor } from '@/lib/textures/material-category';
import { materialPresets } from '@/lib/textures/material-presets';
import { materialPresentation } from '@/lib/textures/material-presentation';
import {
  registerExternalMaterial,
  type ExternalMaterial,
} from '@/lib/textures/external-materials';
import { groupMaterialOptions } from '@/lib/textures/material-library-options';
import records from '@/lib/textures/catalog/materials.json';
import { expect, it } from 'vitest';

it('人字拼纹不会因为英文 herringbone 含有 bone 而混入生物表面', () => {
  expect(materialCategoryFor('Dark brown herringbone parquet', 'Wood')).toBe(
    'wood'
  );
  expect(
    materialCategoryFor('Dark brown herringbone bricks', 'Brick & Block')
  ).toBe('building');
  expect(
    materialCategoryFor('Dark wood herringbone tiles', 'Tile & Ceramic')
  ).toBe('wood');
  expect(
    materialCategoryFor('Dark green-gray herringbone marble', 'Stone & Rock')
  ).toBe('stone');
  expect(materialCategoryFor('White bones', 'Organic')).toBe('organic');
  expect(materialCategoryFor('Crocodile Marble 1', 'Metal')).toBe('stone');
  expect(
    materialCategoryFor(
      'Extra Long Rectangle Brick Texture in Running Bone Layout',
      'Organic'
    )
  ).toBe('building');
  expect(
    materialCategoryFor(
      'Volcanic Herringbone 01',
      'Metal',
      'concrete stone wall'
    )
  ).toBe('building');
});

it('全部材质只进入一个有效的大类，不再按用途跨分类重复', () => {
  for (const preset of [...materialPresets, ...records]) {
    const category = materialCategoryFor(
      preset.name,
      preset.family,
      'keywords' in preset ? preset.keywords : preset.description
    );
    expect(
      materialCategories.filter((entry) => entry.id === category)
    ).toHaveLength(1);
  }
  for (const record of records)
    expect(record.category).toBe(
      materialCategoryFor(record.name, record.family, record.keywords)
    );
});

it('布料和皮革独立分类，分别固定使用救生衣和椅子', () => {
  expect(materialCategoryFor('Woven fabric', 'Fabric & Woven')).toBe('fabric');
  expect(materialCategoryFor('Suede leather', 'Leather')).toBe('leather');
  expect(materialPresentation('fabric').shape).toBe('clothing');
  expect(materialPresentation('Leather018').shape).toBe('furniture');
  expect(materialPresentation('wood').shape).toBe('table');
  expect(
    materialCategories.find((category) => category.id === 'plastic')?.shape
  ).toBe('tire');
  expect(materialCategoryFor('Oak wood floor', 'Wood')).toBe('wood');
  expect(materialCategoryFor('Red bricks', 'Metal')).toBe('building');
});

it('每个材质大类固定对应一个模型，外部材质遵守同一对应关系', () => {
  for (const preset of materialPresets) {
    const category = materialCategoryFor(
      preset.name,
      preset.family,
      'keywords' in preset ? preset.keywords : preset.description
    );
    expect(materialPresentation(preset.id).shape).toBe(
      materialCategories.find((entry) => entry.id === category)!.shape
    );
  }
  for (const record of records) {
    registerExternalMaterial(record as ExternalMaterial);
    expect(
      materialPresentation(record.id as ExternalMaterial['id']).shape
    ).toBe(
      materialCategories.find((entry) => entry.id === record.category)!.shape
    );
  }
});

it('下拉小组按风格分开，同名同风格的多款仍保留随机候选', () => {
  const base = { category: 'metal' as const, keywords: [] };
  const groups = groupMaterialOptions([
    {
      ...base,
      value: 'external:Metal001',
      label: 'Metal 001',
      group: 'Realistic',
    },
    {
      ...base,
      value: 'external:Metal002',
      label: 'Metal 002',
      group: 'Realistic',
    },
    {
      ...base,
      value: 'external:Metal003',
      label: 'Metal 003',
      group: 'Sci-Fi',
    },
  ]);
  expect(groups).toHaveLength(2);
  expect(groups.find((group) => group.group === 'Realistic')!.variants).toEqual(
    ['external:Metal001', 'external:Metal002']
  );
  expect(groups.find((group) => group.group === 'Sci-Fi')!.variants).toEqual([
    'external:Metal003',
  ]);
});
