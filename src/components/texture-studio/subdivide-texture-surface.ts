import { BufferGeometry, Float32BufferAttribute } from 'three';

// 对照原站公用预览的500分段，按贴图坐标细分，而不是按模型原始单位猜精度。
export const materialSurfaceSegments = 500;

export function subdivideTextureSurface(
  source: BufferGeometry,
  segments = materialSurfaceSegments,
  seamMasks?: Uint8Array
) {
  if (!Number.isInteger(segments) || segments < 1)
    throw new Error(`Invalid surface subdivision count: ${segments}.`);
  const attributes = Object.entries(source.attributes).map(
    ([name, attribute]) => ({
      name,
      attribute,
      values: [] as number[],
      offset: 0,
    })
  );
  let stride = 0;
  for (const entry of attributes) {
    entry.offset = stride;
    stride += entry.attribute.itemSize;
  }
  const uv = attributes.find((entry) => entry.name === 'uv');
  if (!uv)
    throw new Error(
      'The model is missing texture coordinates required for displacement.'
    );
  const edgeSquared = 1 / (segments * segments);
  const weights: number[] = [];
  let seamMask = 0;
  const readVertex = (vertex: number) => {
    const values = new Array<number>(stride);
    for (const entry of attributes)
      for (let component = 0; component < entry.attribute.itemSize; component++)
        values[entry.offset + component] = entry.attribute.getComponent(
          vertex,
          component
        );
    if (
      !Number.isFinite(values[uv.offset]) ||
      !Number.isFinite(values[uv.offset + 1])
    )
      throw new Error(`Invalid texture coordinates at model vertex ${vertex}.`);
    return values;
  };
  const appendVertex = (vertex: number[]) => {
    for (const entry of attributes)
      for (let component = 0; component < entry.attribute.itemSize; component++)
        entry.values.push(vertex[entry.offset + component]);
    if (seamMasks) weights.push(vertex[stride] & seamMask ? 0 : 1);
  };
  const uvDistance = (a: number[], b: number[]) =>
    (a[uv.offset] - b[uv.offset]) ** 2 +
    (a[uv.offset + 1] - b[uv.offset + 1]) ** 2;
  const midpoint = (a: number[], b: number[]) => {
    const result = a.map((value, index) => (value + b[index]) / 2);
    if (seamMasks) result[stride] = a[stride] & b[stride];
    return result;
  };
  const splitTriangle = (a: number[], b: number[], c: number[]) => {
    const ab = uvDistance(a, b),
      bc = uvDistance(b, c),
      ca = uvDistance(c, a);
    if (Math.max(ab, bc, ca) <= edgeSquared) {
      appendVertex(a);
      appendVertex(b);
      appendVertex(c);
      return;
    }
    if (ab >= bc && ab >= ca) {
      const middle = midpoint(a, b);
      splitTriangle(a, middle, c);
      splitTriangle(middle, b, c);
    } else if (bc >= ca) {
      const middle = midpoint(b, c);
      splitTriangle(a, b, middle);
      splitTriangle(a, middle, c);
    } else {
      const middle = midpoint(c, a);
      splitTriangle(a, b, middle);
      splitTriangle(middle, b, c);
    }
  };
  const count = source.getAttribute('position').count;
  for (let vertex = 0; vertex < count; vertex += 3) {
    const a = readVertex(vertex);
    const b = readVertex(vertex + 1);
    const c = readVertex(vertex + 2);
    if (seamMasks) {
      seamMask = seamMasks[vertex / 3];
      // 三个低位代表边，高三位只代表原三角形的三个角。
      a.push(5 | 8);
      b.push(3 | 16);
      c.push(6 | 32);
    }
    splitTriangle(a, b, c);
  }
  const refined = new BufferGeometry();
  for (const entry of attributes)
    refined.setAttribute(
      entry.name,
      new Float32BufferAttribute(entry.values, entry.attribute.itemSize)
    );
  if (seamMasks)
    refined.setAttribute(
      'displacementWeight',
      new Float32BufferAttribute(weights, 1)
    );
  return refined;
}
