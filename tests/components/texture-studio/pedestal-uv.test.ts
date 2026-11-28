import { projectPedestalUv } from '@/components/texture-studio/pedestal-uv';
import { BufferGeometry, Float32BufferAttribute } from 'three';
import { expect, it } from 'vitest';

it('石墩不同侧面的砖纹都按高度横向排列，顶部沿顶面铺设', () => {
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    'position',
    new Float32BufferAttribute([1, 2, 1, 1, 2, -1, -1, 2, -1, 1, 3, 1], 3)
  );
  geometry.setAttribute(
    'uv',
    new Float32BufferAttribute([0.2, 0.2, 0.5, 0.5, 0.1, 0.5, 0.8, 0.8], 2)
  );
  projectPedestalUv(geometry);
  const uv = geometry.getAttribute('uv');
  for (let vertex = 0; vertex < 3; vertex++)
    expect(uv.getY(vertex)).toBeCloseTo(0.5 - 2 * 0.23);
  expect(uv.getY(3)).toBeCloseTo(0.5 + 1 * 0.23);
  geometry.dispose();
});
