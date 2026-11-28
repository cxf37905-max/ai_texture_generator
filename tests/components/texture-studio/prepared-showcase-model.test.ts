import { afterEach, expect, it, vi } from 'vitest';
import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
} from 'three';
import { encodePreparedShowcaseModel } from '../../../scripts/encode-prepared-showcase-model';
import { decodePreparedShowcaseModel } from '@/components/texture-studio/prepared-showcase-model';
import { readPreparedShowcaseModel } from '@/components/texture-studio/read-prepared-showcase-model';
import manifest from '@/lib/textures/catalog/prepared-models.json';
afterEach(() => vi.unstubAllGlobals());

it('无损保存顶点、法线、UV、接缝权重、原连线顺序、材质槽和边界', async () => {
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    'position',
    new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3)
  );
  geometry.setAttribute(
    'normal',
    new Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)
  );
  geometry.setAttribute(
    'uv',
    new Float32BufferAttribute([0.1, 0.2, 1.1, 0.2, 0.1, 1.2], 2)
  );
  geometry.setAttribute(
    'displacementWeight',
    new Float32BufferAttribute([0, 1, 0], 1)
  );
  geometry.setIndex([2, 0, 1]);
  geometry.addGroup(0, 3, 1);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  const material = new MeshBasicMaterial();
  const mesh = new Mesh(geometry, [material, material]);
  mesh.name = '测试表面';
  mesh.userData.materialSlots = [false, true];
  const model = new Group();
  model.add(mesh);
  const encoded = await encodePreparedShowcaseModel(model);
  const decoded = await decodePreparedShowcaseModel(
    encoded.buffer as ArrayBuffer
  );
  expect(decoded[0].name).toBe(mesh.name);
  expect(decoded[0].materialSlots).toEqual([false, true]);
  const restored = decoded[0].geometry;
  for (const [name, attribute] of Object.entries(geometry.attributes))
    expect([...restored.getAttribute(name).array]).toEqual([
      ...attribute.array,
    ]);
  expect([...restored.index!.array]).toEqual([2, 0, 1]);
  expect(restored.groups).toEqual(geometry.groups);
  expect(restored.boundingBox).toEqual(geometry.boundingBox);
  expect(restored.boundingSphere).toEqual(geometry.boundingSphere);
  restored.dispose();
  geometry.dispose();
  material.dispose();
});
it('拒绝无法识别的文件版本', async () => {
  const json = new TextEncoder().encode(
    JSON.stringify({ version: 99, meshes: [] })
  );
  const buffer = new ArrayBuffer(4 + json.length);
  new DataView(buffer).setUint32(0, json.length, true);
  new Uint8Array(buffer).set(json, 4);
  await expect(decodePreparedShowcaseModel(buffer)).rejects.toThrow();
});
it('下载失败时说明具体文件和 HTTP 状态', async () => {
  vi.stubGlobal('fetch', async () => new Response(null, { status: 503 }));
  await expect(
    readPreparedShowcaseModel('https://assets.invalid/', 'rim', true)
  ).rejects.toThrow(
    `预计算模型读取失败（HTTP 503）：https://assets.invalid/${manifest.rim.current.file}`
  );
});
it('没有预计算文件时立即报错', async () => {
  await expect(
    readPreparedShowcaseModel('https://assets.invalid/', 'missing-model', true)
  ).rejects.toThrow('missing-model');
});
