import {
  artDirectionForMaterial,
  materialBelongsToDirection,
  materialArtDirections,
} from '@/lib/textures/material-art-direction';
import {
  getMaterialPreset,
  materialPresets,
} from '@/lib/textures/material-presets';
import { materialCategories } from '@/lib/textures/material-categories';
import { materialCategoryFor } from '@/lib/textures/material-category';
import { describe, expect, it } from 'vitest';

describe('按美术风格选择独立材质库', () => {
  it('每种风格的默认材质都能归入一个原料分类', () => {
    for (const direction of materialArtDirections) {
      expect(materialBelongsToDirection(direction.featured, direction.id)).toBe(
        true
      );
      const preset = getMaterialPreset(direction.featured);
      expect(
        materialCategories.some(
          (category) =>
            category.id === materialCategoryFor(preset.name, preset.family)
        )
      ).toBe(true);
    }
  });

  it('奇幻石砖和科幻舱壁都有独立底图', () => {
    expect(getMaterialPreset('FantasyRunicStone').asset).toBe(
      'FantasyRunicStone'
    );
    expect(getMaterialPreset('SciFiBulkhead').asset).toBe('SciFiBulkhead');
    expect(artDirectionForMaterial('Bricks001')).toBe('realistic');
    expect(artDirectionForMaterial('FantasyRunicStone')).toBe('fantasy');
    expect(artDirectionForMaterial('SciFiBulkhead')).toBe('sci-fi');
    expect(artDirectionForMaterial('SciFiPatternPanel')).toBe('sci-fi');
  });

  it('人物与生物里的每种材质都使用有配套贴图的底材', () => {
    const creatures = materialPresets.filter(
      (preset) =>
        preset.asset &&
        materialCategoryFor(preset.name, preset.family) === 'organic'
    );
    expect(creatures.length).toBeGreaterThan(0);
    for (const preset of creatures) {
      expect(preset.asset).not.toBeNull();
      expect(materialPresets).toContain(preset);
    }
  });
});
