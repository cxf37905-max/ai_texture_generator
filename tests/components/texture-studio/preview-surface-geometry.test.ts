import {
  Box3,
  BoxGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  Matrix4,
  Mesh,
  Vector3,
} from 'three';
import { expect, it } from 'vitest';
import {
  capturePreviewPose,
  preparePreviewSurface,
} from '@/components/texture-studio/preview-surface-geometry';

it('铺图不同的共用边在细分后仍固定，边外保留正常凸起', () => {
  const source = new BufferGeometry();
  source.setAttribute(
    'position',
    new Float32BufferAttribute(
      [0, 0, 0, 0, 1, 0, -1, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0],
      3
    )
  );
  source.setAttribute(
    'uv',
    new Float32BufferAttribute([0, 0, 0, 1, 1, 0, 0.5, 1, 0.5, 0, 1, 0], 2)
  );
  source.computeVertexNormals();
  const surface = preparePreviewSurface(
    source,
    new Matrix4(),
    new Set([0]),
    4,
    true
  );
  const position = surface.getAttribute('position');
  const weight = surface.getAttribute('displacementWeight');
  let seamMidpoints = 0;
  for (let i = 0; i < position.count; i++) {
    const onSeam = position.getX(i) === 0;
    expect(weight.getX(i)).toBe(onSeam ? 0 : 1);
    if (onSeam && position.getY(i) === 0.5) seamMidpoints++;
  }
  expect(seamMidpoints).toBe(2);
});

it('保留作者模型已经设置好的形状，不把轮毂等模型退回未应用的形状', () => {
  const source = new BoxGeometry(1, 1, 1);
  const position = source.getAttribute('position');
  const target = new Float32Array(position.array);
  for (let vertex = 0; vertex < position.count; vertex++)
    target[vertex * 3] *= 2;
  source.morphAttributes.position = [new Float32BufferAttribute(target, 3)];
  const mesh = new Mesh(source);
  mesh.morphTargetInfluences![0] = 1;
  const captured = capturePreviewPose(mesh);
  captured.computeBoundingBox();
  expect(captured.boundingBox!.getSize(new Vector3()).x).toBe(2);
  expect(
    Math.max(
      ...Array.from(position.array).filter((_, index) => index % 3 === 0)
    )
  ).toBe(0.5);
  captured.dispose();
  source.dispose();
});

it('细分后保持箱子原有轮廓、中心和材质分组，不把方正表面改歪', () => {
  const source = new BoxGeometry(0.8, 0.4, 0.5);
  const transform = new Matrix4().makeScale(3, 3, 3);
  const expected = source.clone().applyMatrix4(transform);
  expected.computeBoundingBox();
  const result = preparePreviewSurface(
    source,
    transform,
    new Set([0, 1, 2, 3, 4, 5]),
    16
  );
  expect(result.boundingBox!.min.toArray()).toEqual(
    expected.boundingBox!.min.toArray()
  );
  expect(result.boundingBox!.max.toArray()).toEqual(
    expected.boundingBox!.max.toArray()
  );
  expect(result.boundingBox!.getCenter(new Vector3()).length()).toBeLessThan(
    1e-6
  );
  expect(result.groups.map((group) => group.materialIndex)).toEqual([
    0, 1, 2, 3, 4, 5,
  ]);
  const vertices = result.getAttribute('position');
  const point = new Vector3();
  for (let vertex = 0; vertex < vertices.count; vertex++) {
    point.fromBufferAttribute(vertices, vertex);
    const distanceToFace = Math.min(
      Math.abs(Math.abs(point.x) - 1.2),
      Math.abs(Math.abs(point.y) - 0.6),
      Math.abs(Math.abs(point.z) - 0.75)
    );
    expect(distanceToFace).toBeLessThan(1e-6);
  }
  source.dispose();
  expected.dispose();
  result.dispose();
});

it('不同原始单位的模型，统一后有同样的细分精度，不由原始大小决定凹凸', () => {
  const source = new BoxGeometry(1, 1, 1);
  const largerSource = new BoxGeometry(10, 10, 10);
  const first = preparePreviewSurface(source, new Matrix4(), new Set([0]), 16);
  const second = preparePreviewSurface(
    largerSource,
    new Matrix4().makeScale(0.1, 0.1, 0.1),
    new Set([0]),
    16
  );
  expect(first.getAttribute('position').array).toEqual(
    second.getAttribute('position').array
  );
  expect(new Box3().copy(first.boundingBox!).equals(second.boundingBox!)).toBe(
    true
  );
  source.dispose();
  largerSource.dispose();
  first.dispose();
  second.dispose();
});

it('关闭细分后保留原模型三角形、尺寸、铺图坐标和材质分组', () => {
  const source = new BoxGeometry(1, 0.5, 0.8);
  const transform = new Matrix4().makeScale(2, 2, 2);
  const slots = new Set([0, 1, 2, 3, 4, 5]);
  const original = preparePreviewSurface(
    source,
    transform,
    slots,
    16,
    true,
    false
  );
  const refined = preparePreviewSurface(source, transform, slots, 16, true);
  expect(original.index!.count).toBe(source.index!.count);
  expect(refined.index!.count).toBeGreaterThan(original.index!.count);
  expect(original.boundingBox!.equals(refined.boundingBox!)).toBe(true);
  expect(original.groups.map((group) => group.materialIndex)).toEqual(
    source.groups.map((group) => group.materialIndex)
  );
  const sourceUv = source.getAttribute('uv');
  const originalUv = original.getAttribute('uv');
  const coordinates = new Set(
    Array.from(
      { length: sourceUv.count },
      (_, index) => `${sourceUv.getX(index)},${sourceUv.getY(index)}`
    )
  );
  for (let vertex = 0; vertex < originalUv.count; vertex++)
    expect(
      coordinates.has(`${originalUv.getX(vertex)},${originalUv.getY(vertex)}`)
    ).toBe(true);
  expect(original.getAttribute('displacementWeight').count).toBe(
    original.getAttribute('position').count
  );
  expect(source.index!.count).toBe(36);
  source.dispose();
  original.dispose();
  refined.dispose();
});
