import { BufferGeometry, Float32BufferAttribute } from 'three';
import { expect, it } from 'vitest';
import { subdivideTextureSurface } from '@/components/texture-studio/subdivide-texture-surface';

it('贴图边长按原站500分段控制，新增顶点只在线性表面内，不改变原始形状', () => {
  const source = new BufferGeometry();
  source.setAttribute(
    'position',
    new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3)
  );
  source.setAttribute(
    'uv',
    new Float32BufferAttribute([0, 0, 0.02, 0, 0, 0.02], 2)
  );
  const refined = subdivideTextureSurface(source);
  const positions = refined.getAttribute('position');
  const uv = refined.getAttribute('uv');
  let maxEdge = 0;
  for (let vertex = 0; vertex < positions.count; vertex += 3)
    for (let corner = 0; corner < 3; corner++) {
      const a = vertex + corner,
        b = vertex + ((corner + 1) % 3);
      maxEdge = Math.max(
        maxEdge,
        Math.hypot(uv.getX(a) - uv.getX(b), uv.getY(a) - uv.getY(b))
      );
      expect(positions.getZ(a)).toBe(0);
      expect(positions.getX(a)).toBeCloseTo(uv.getX(a) / 0.02, 6);
      expect(positions.getY(a)).toBeCloseTo(uv.getY(a) / 0.02, 6);
    }
  expect(maxEdge).toBeLessThanOrEqual(1 / 500 + 1e-9);
  source.dispose();
  refined.dispose();
});
