import {
  BufferGeometry,
  Float32BufferAttribute,
  Vector3,
  type Matrix4,
  type Mesh,
} from 'three';
import {
  mergeGeometries,
  mergeVertices,
} from 'three/addons/utils/BufferGeometryUtils.js';

import {
  materialSurfaceSegments,
  subdivideTextureSurface,
} from './subdivide-texture-surface';
import {
  displacementSeamEdges,
  seamDisplacementWeights,
} from './displacement-seam-edges';

export function capturePreviewPose(mesh: Mesh) {
  const influences = mesh.morphTargetInfluences;
  if (!influences?.some((weight) => weight !== 0)) return mesh.geometry;
  const geometry = mesh.geometry.clone();
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const point = new Vector3();
  const direction = new Vector3();
  const original = new Vector3();
  for (let vertex = 0; vertex < position.count; vertex++) {
    mesh.getVertexPosition(vertex, point);
    position.setXYZ(vertex, point.x, point.y, point.z);
    original.fromBufferAttribute(mesh.geometry.getAttribute('normal'), vertex);
    direction.copy(original);
    mesh.geometry.morphAttributes.normal?.forEach((attribute, index) => {
      point.fromBufferAttribute(attribute, vertex);
      if (!geometry.morphTargetsRelative) point.sub(original);
      direction.addScaledVector(point, influences[index]);
    });
    direction.normalize();
    normal.setXYZ(vertex, direction.x, direction.y, direction.z);
  }
  geometry.morphAttributes = {};
  return geometry;
}

function copySurfaceRange(
  geometry: BufferGeometry,
  start: number,
  count: number
) {
  const part = new BufferGeometry();
  for (const name of ['position', 'normal', 'uv', 'uv1', 'color']) {
    const attribute = geometry.getAttribute(name);
    if (!attribute) continue;
    const values = new Float32Array(count * attribute.itemSize);
    for (let vertex = 0; vertex < count; vertex++)
      for (let component = 0; component < attribute.itemSize; component++)
        values[vertex * attribute.itemSize + component] =
          attribute.getComponent(start + vertex, component);
    part.setAttribute(
      name,
      new Float32BufferAttribute(values, attribute.itemSize)
    );
  }
  return part;
}

function reverseSurfaceWinding(geometry: BufferGeometry) {
  for (const attribute of Object.values(geometry.attributes)) {
    for (let vertex = 0; vertex < attribute.count; vertex += 3)
      for (let component = 0; component < attribute.itemSize; component++) {
        const value = attribute.getComponent(vertex + 1, component);
        attribute.setComponent(
          vertex + 1,
          component,
          attribute.getComponent(vertex + 2, component)
        );
        attribute.setComponent(vertex + 2, component, value);
      }
  }
}

// 先把模型统一为展示尺寸，再细分贴图表面；不改变原模型轮廓和贴图位置。
export function preparePreviewSurface(
  source: BufferGeometry,
  transform: Matrix4,
  texturedSlots: ReadonlySet<number>,
  segments = materialSurfaceSegments,
  preserveSeams = false,
  subdivide = true
) {
  const geometry = source.index ? source.toNonIndexed() : source.clone();
  geometry.applyMatrix4(transform);
  if (transform.determinant() < 0) reverseSurfaceWinding(geometry);
  const groups = source.groups.length
    ? source.groups
    : [
        {
          start: 0,
          count: geometry.getAttribute('position').count,
          materialIndex: 0,
        },
      ];
  const parts = groups.map((group) => {
    const part = copySurfaceRange(geometry, group.start, group.count);
    const textured = texturedSlots.has(group.materialIndex ?? 0);
    if (!textured || !subdivide) {
      // 原网格保留接缝保护，非贴图槽位的位移权重补全为 1。
      if (preserveSeams)
        part.setAttribute(
          'displacementWeight',
          new Float32BufferAttribute(
            textured
              ? seamDisplacementWeights(part)
              : new Float32Array(part.getAttribute('position').count).fill(1),
            1
          )
        );
      return part;
    }
    const refined = subdivideTextureSurface(
      part,
      segments,
      preserveSeams ? displacementSeamEdges(part) : undefined
    );
    part.dispose();
    return refined;
  });
  geometry.dispose();
  const result = mergeGeometries(parts);
  if (!result) {
    for (const part of parts) part.dispose();
    throw new Error(
      'The model has inconsistent surface attributes and cannot display displacement.'
    );
  }
  let start = 0;
  parts.forEach((part, index) => {
    const count = part.getAttribute('position').count;
    result.addGroup(start, count, groups[index].materialIndex ?? 0);
    start += count;
    part.dispose();
  });
  result.normalizeNormals();
  const indexed = mergeVertices(result, 1e-6);
  result.dispose();
  indexed.computeBoundingBox();
  indexed.computeBoundingSphere();
  return indexed;
}
