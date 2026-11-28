import { straightenPedestal } from '@/components/texture-studio/pedestal-upright';
import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import { expect, it } from 'vitest';

it('把石墩原本偏斜的柱身轴扶正，并保持点间距离', () => {
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    'position',
    new Float32BufferAttribute(
      [
        -0.005652800888883054, -1, 0.00454954875167944, 0.005652800888883054, 1,
        -0.00454954875167944,
      ],
      3
    )
  );
  const position = geometry.getAttribute('position');
  const before = new Vector3()
    .fromBufferAttribute(position, 0)
    .distanceTo(new Vector3().fromBufferAttribute(position, 1));
  straightenPedestal(geometry);
  for (let vertex = 0; vertex < position.count; vertex++) {
    expect(position.getX(vertex)).toBeCloseTo(0, 7);
    expect(position.getZ(vertex)).toBeCloseTo(0, 7);
  }
  expect(
    new Vector3()
      .fromBufferAttribute(position, 0)
      .distanceTo(new Vector3().fromBufferAttribute(position, 1))
  ).toBeCloseTo(before, 6);
  geometry.dispose();
});
