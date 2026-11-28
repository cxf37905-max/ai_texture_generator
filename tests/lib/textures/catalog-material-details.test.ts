import { expect, it } from 'vitest';
import { readableMaterialName } from '@/lib/textures/catalog-material-details';

it('用作者标签命名，不凭空猜测布料成分', () => {
  expect(
    readableMaterialName('Fabric 005', ['blue', 'white', 'stripes', 'fabric'])
  ).toBe('White-and-blue striped fabric');
  expect(
    readableMaterialName('Fabric 007', ['blue', 'diamond', 'fabric'])
  ).toBe('Blue diamond-pattern fabric');
  expect(
    readableMaterialName('Fabric 007', ['blue', 'diamond', 'fabric'])
  ).not.toMatch(/cotton|silk|wool/);
});
