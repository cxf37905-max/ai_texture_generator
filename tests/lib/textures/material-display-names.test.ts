import { expect, it, vi } from 'vitest';
import { availableMaterialPresets } from '@/lib/textures/material-presets';
import { libraryMaterials } from '@/lib/textures/library-catalog';

vi.mock('server-only', () => ({}));

// 检查用户实际看到的列表，不把同一素材的内部别名误算成两款。
const visibleMaterials: { id: string; name: string; displayName?: string }[] = [
  ...availableMaterialPresets,
  ...libraryMaterials,
];
const nounForms: Record<string, string> = {
  bricks: 'brick',
  tiles: 'tile',
  planks: 'plank',
  boards: 'board',
  stones: 'stone',
  rocks: 'rock',
  panels: 'panel',
  blocks: 'block',
  leaves: 'leaf',
  pebbles: 'pebble',
  floors: 'floor',
  walls: 'wall',
  scales: 'scale',
  lines: 'line',
  patches: 'patch',
  fibres: 'fiber',
  fibers: 'fiber',
};

function comparableName(name: string) {
  return name
    .toLowerCase()
    .replace(/grey/g, 'gray')
    .replace(/wine[- ]red|burgundy/g, 'winered')
    .replace(/deep/g, 'dark')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .map((word) => nounForms[word] ?? word)
    .join(' ');
}

it('全目录不能仅靠单复数、英美拼写或深浅近义词区分材质', () => {
  const names = new Map<string, string>();
  for (const material of visibleMaterials) {
    const label = material.displayName ?? material.name;
    const key = comparableName(label);
    expect(
      names.get(key),
      `${material.id} 与 ${names.get(key)} 的名称没有实际区别：${label}`
    ).toBeUndefined();
    names.set(key, material.id);
  }
});

it('展示名称不使用编号或描述句来凑出不同名字', () => {
  for (const material of visibleMaterials) {
    const label = material.displayName ?? material.name;
    expect(label, material.id).not.toMatch(
      /(?:[·#]\s*\d+|\bvariant\s*\d*|\s\d+)$/i
    );
    expect(label, material.id).not.toMatch(
      /,\s*(?:with|featuring)|\bwith a\b/i
    );
  }
});
