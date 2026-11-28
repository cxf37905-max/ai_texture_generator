import { MeshoptEncoder } from 'meshoptimizer/encoder';
import type { Group, Mesh } from 'three';
import {
  preparedModelSchema,
  type PreparedModelMetadata,
} from '../src/lib/textures/prepared-model-format';

export async function encodePreparedShowcaseModel(model: Group) {
  await MeshoptEncoder.ready;
  const metadata: PreparedModelMetadata = { version: 2, meshes: [] };
  const chunks: Uint8Array[] = [];
  let offset = 0;
  const append = (chunk: Uint8Array) => {
    const start = offset;
    chunks.push(chunk);
    offset += chunk.byteLength;
    return start;
  };
  for (const mesh of model.children as Mesh[]) {
    const geometry = mesh.geometry;
    if (!geometry.index || !geometry.boundingBox || !geometry.boundingSphere)
      throw new Error(`预计算模型缺少索引或边界：${mesh.name}`);
    const attributes = Object.entries(geometry.attributes).map(
      ([name, attribute]) => {
        if (!(attribute.array instanceof Float32Array))
          throw new Error(`预计算属性必须为浮点数：${mesh.name}/${name}`);
        const bytes = new Uint8Array(
          attribute.array.buffer,
          attribute.array.byteOffset,
          attribute.array.byteLength
        );
        const encoded = MeshoptEncoder.encodeVertexBuffer(
          bytes,
          attribute.count,
          attribute.itemSize * 4
        );
        return {
          name,
          itemSize: attribute.itemSize,
          normalized: attribute.normalized,
          offset: append(encoded),
          length: attribute.array.length,
          byteLength: encoded.byteLength,
        };
      }
    );
    const index = geometry.index.array;
    if (!(index instanceof Uint16Array || index instanceof Uint32Array))
      throw new Error(`预计算模型索引类型无效：${mesh.name}`);
    const encoded = MeshoptEncoder.encodeIndexSequence(
      new Uint8Array(index.buffer, index.byteOffset, index.byteLength),
      index.length,
      index.BYTES_PER_ELEMENT
    );
    metadata.meshes.push({
      name: mesh.name,
      materialSlots: mesh.userData.materialSlots,
      attributes,
      indices: {
        offset: append(encoded),
        length: index.length,
        byteLength: encoded.byteLength,
        stride: index.BYTES_PER_ELEMENT as 2 | 4,
      },
      groups: geometry.groups,
      bounds: {
        box: [
          ...geometry.boundingBox.min.toArray(),
          ...geometry.boundingBox.max.toArray(),
        ] as [number, number, number, number, number, number],
        sphere: [
          ...geometry.boundingSphere.center.toArray(),
          geometry.boundingSphere.radius,
        ] as [number, number, number, number],
      },
    });
  }
  const json = new TextEncoder().encode(
    JSON.stringify(preparedModelSchema.parse(metadata))
  );
  const bodyStart = 4 + Math.ceil(json.length / 4) * 4;
  const buffer = new Uint8Array(bodyStart + offset);
  new DataView(buffer.buffer).setUint32(0, json.length, true);
  buffer.set(json, 4);
  offset = bodyStart;
  for (const chunk of chunks) {
    buffer.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return buffer;
}
