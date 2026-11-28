import { Box3, BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { preparedModelSchema } from '@/lib/textures/prepared-model-format';

export interface PreparedShowcaseMesh {
  name: string;
  geometry: BufferGeometry;
  materialSlots: boolean[];
}

export async function decodePreparedShowcaseModel(buffer: ArrayBuffer) {
  const jsonLength = new DataView(buffer).getUint32(0, true);
  const metadata = preparedModelSchema.parse(
    JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, jsonLength)))
  );
  const bodyStart = 4 + Math.ceil(jsonLength / 4) * 4;
  await MeshoptDecoder.ready;
  const meshes: PreparedShowcaseMesh[] = [];
  const names = new Set<string>();
  for (const mesh of metadata.meshes) {
    if (names.has(mesh.name))
      throw new Error(`预计算模型包含重复部件：${mesh.name}`);
    names.add(mesh.name);
    const geometry = new BufferGeometry();
    for (const attribute of mesh.attributes) {
      const values = new Float32Array(attribute.length);
      MeshoptDecoder.decodeVertexBuffer(
        new Uint8Array(values.buffer),
        attribute.length / attribute.itemSize,
        attribute.itemSize * 4,
        new Uint8Array(
          buffer,
          bodyStart + attribute.offset,
          attribute.byteLength
        )
      );
      geometry.setAttribute(
        attribute.name,
        new BufferAttribute(values, attribute.itemSize, attribute.normalized)
      );
    }
    const indices =
      mesh.indices.stride === 2
        ? new Uint16Array(mesh.indices.length)
        : new Uint32Array(mesh.indices.length);
    MeshoptDecoder.decodeIndexSequence(
      new Uint8Array(indices.buffer),
      mesh.indices.length,
      mesh.indices.stride,
      new Uint8Array(
        buffer,
        bodyStart + mesh.indices.offset,
        mesh.indices.byteLength
      )
    );
    geometry.setIndex(new BufferAttribute(indices, 1));
    geometry.groups = mesh.groups;
    const [minX, minY, minZ, maxX, maxY, maxZ] = mesh.bounds.box;
    geometry.boundingBox = new Box3(
      new Vector3(minX, minY, minZ),
      new Vector3(maxX, maxY, maxZ)
    );
    const [x, y, z, radius] = mesh.bounds.sphere;
    geometry.boundingSphere = new Sphere(new Vector3(x, y, z), radius);
    meshes.push({
      name: mesh.name,
      geometry,
      materialSlots: mesh.materialSlots,
    });
  }
  return meshes;
}
