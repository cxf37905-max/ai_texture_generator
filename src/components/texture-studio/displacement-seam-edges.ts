import type { BufferGeometry } from 'three';

// 同一条模型边的两侧，如果读图位置或凸起方向不同，就固定共用的边。
export function displacementSeamEdges(surface: BufferGeometry) {
  const position = surface.getAttribute('position');
  const uv = surface.getAttribute('uv');
  const normal = surface.getAttribute('normal');
  const positionKeys = Array.from({ length: position.count }, (_, index) =>
    [position.getX(index), position.getY(index), position.getZ(index)]
      .map((value) => Math.round(value * 1e6))
      .join(',')
  );
  const surfaceKeys = Array.from({ length: position.count }, (_, index) =>
    [
      uv.getX(index),
      uv.getY(index),
      normal.getX(index),
      normal.getY(index),
      normal.getZ(index),
    ]
      .map((value) => Math.round(value * 1e6))
      .join(',')
  );
  const masks = new Uint8Array(position.count / 3);
  const edges = new Map<
    string,
    { triangle: number; bit: number; surface: string }
  >();
  const seamPoints = new Set<string>();
  for (let start = 0; start < position.count; start += 3) {
    const triangle = start / 3;
    for (let edge = 0; edge < 3; edge++) {
      let a = start + edge;
      let b = start + ((edge + 1) % 3);
      if (positionKeys[a] === positionKeys[b]) continue;
      if (positionKeys[a] > positionKeys[b]) [a, b] = [b, a];
      const key = `${positionKeys[a]}|${positionKeys[b]}`;
      const surface = `${surfaceKeys[a]}|${surfaceKeys[b]}`;
      const bit = 1 << edge;
      const other = edges.get(key);
      if (!other) edges.set(key, { triangle, bit, surface });
      else if (other.surface !== surface || masks[other.triangle] & other.bit) {
        masks[other.triangle] |= other.bit;
        masks[triangle] |= bit;
        seamPoints.add(positionKeys[a]);
        seamPoints.add(positionKeys[b]);
      }
    }
  }
  for (let index = 0; index < positionKeys.length; index++) {
    if (seamPoints.has(positionKeys[index]))
      masks[Math.floor(index / 3)] |= 1 << (3 + (index % 3));
  }
  return masks;
}

// 跳细分的扫描资产（索引几何）直接在原始顶点上标记 UV 接缝权重：
// 接缝顶点为 0，其余为 1。位移在接缝两侧同步归零，裂缝闭合。
export function seamDisplacementWeights(surface: BufferGeometry) {
  const position = surface.getAttribute('position');
  const uv = surface.getAttribute('uv');
  const normal = surface.getAttribute('normal');
  const weights = new Float32Array(position.count).fill(1);
  if (!uv || !normal) return weights;
  const positionKeys = Array.from({ length: position.count }, (_, index) =>
    [position.getX(index), position.getY(index), position.getZ(index)]
      .map((value) => Math.round(value * 1e6))
      .join(',')
  );
  const surfaceKeys = Array.from({ length: position.count }, (_, index) =>
    [
      uv.getX(index),
      uv.getY(index),
      normal.getX(index),
      normal.getY(index),
      normal.getZ(index),
    ]
      .map((value) => Math.round(value * 1e6))
      .join(',')
  );
  const triangleIndex = surface.getIndex();
  const cornerCount = triangleIndex ? triangleIndex.count : position.count;
  const cornerVertex = (corner: number) =>
    triangleIndex ? triangleIndex.getX(corner) : corner;
  const edges = new Map<string, { a: number; b: number; surface: string }>();
  const seamVertices = new Set<string>();
  for (let start = 0; start < cornerCount; start += 3) {
    for (let edge = 0; edge < 3; edge++) {
      const va = cornerVertex(start + edge);
      const vb = cornerVertex(start + ((edge + 1) % 3));
      if (va === vb || positionKeys[va] === positionKeys[vb]) continue;
      const [a, b] =
        positionKeys[va] <= positionKeys[vb] ? [va, vb] : [vb, va];
      const key = `${positionKeys[a]}|${positionKeys[b]}`;
      const surface = `${surfaceKeys[a]}|${surfaceKeys[b]}`;
      const other = edges.get(key);
      if (!other) edges.set(key, { a, b, surface });
      else if (other.surface !== surface) {
        seamVertices.add(positionKeys[other.a]);
        seamVertices.add(positionKeys[other.b]);
        seamVertices.add(positionKeys[a]);
        seamVertices.add(positionKeys[b]);
      }
    }
  }
  for (let vertex = 0; vertex < position.count; vertex++) {
    if (seamVertices.has(positionKeys[vertex])) weights[vertex] = 0;
  }
  return weights;
}
