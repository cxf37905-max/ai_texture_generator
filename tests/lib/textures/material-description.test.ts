import {
  artDirectionForMaterial,
  materialArtDirections,
} from '@/lib/textures/material-art-direction';
import { parseMaterialDescription } from '@/lib/textures/material-description';
import {
  registerExternalMaterial,
  type ExternalMaterial,
} from '@/lib/textures/external-materials';
import {
  availableMaterialPresets,
  materialPresets,
} from '@/lib/textures/material-presets';
import { expect, it } from 'vitest';

it('从中文描述里提取奇幻、石砖和苔藓', () => {
  const query = parseMaterialDescription('魔兽感觉的苔藓石砖墙', 'realistic');
  expect(query.style).toBe('fantasy');
  expect(query.terms).toContain('brick');
  expect(query.details).toContain('moss');
  expect(query.category).toBe('building');
});

it('羽毛与毛皮分别匹配，木地板归入木材', () => {
  expect(parseMaterialDescription('蓝色羽毛', 'fantasy').terms).toEqual([
    'feather',
  ]);
  expect(parseMaterialDescription('棕色毛皮', 'fantasy').terms).toEqual([
    'fur',
  ]);
  expect(parseMaterialDescription('真实橡木地板', 'fantasy').category).toBe(
    'wood'
  );
});

it('原有的写实涂漆素材不因名字里有 Painted 而被错分为风格化', () => {
  expect(artDirectionForMaterial('PaintedPlaster017')).toBe('realistic');
  expect(artDirectionForMaterial('PaintedStoneFloor011')).toBe('stylized-pbr');
  expect(artDirectionForMaterial('PaintedBricks001')).toBe('realistic');
  expect(artDirectionForMaterial('ArtistBricks001')).toBe('stylized-pbr');
  expect(new Set(materialPresets.map(({ id }) => id)).size).toBe(
    materialPresets.length
  );
});

it('每种可选风格都有可读取原作者配套图的默认材质', () => {
  for (const direction of materialArtDirections)
    expect(
      availableMaterialPresets.some(({ id }) => id === direction.featured)
    ).toBe(true);
  expect(availableMaterialPresets.every(({ asset }) => asset !== null)).toBe(
    true
  );
  expect(
    availableMaterialPresets.some(({ id }) => id === 'FantasyRunicStone')
  ).toBe(false);
});

it('拒绝外部素材标识和下载来源不一致的数据', () => {
  const preset: ExternalMaterial = {
    id: 'external:Wood049',
    asset: 'external-Wood050',
    name: 'Oak wood',
    family: 'Wood',
    color: '#948a78',
    roughness: 0.6,
    metallic: false,
    keywords: 'oak wood',
  };
  expect(() => registerExternalMaterial(preset)).toThrow(
    'Invalid external material information'
  );
});
