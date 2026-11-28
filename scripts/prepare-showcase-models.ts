import { createHash } from 'node:crypto';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { config } from 'dotenv';
import { S3mini } from 's3mini';
import {
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { materialCategories } from '../src/lib/textures/material-categories';
import type { ModelShape } from '../src/lib/textures/material-presets';
import { materialSurfaceSegments } from '../src/components/texture-studio/subdivide-texture-surface';
import { showcaseModels } from '../src/components/texture-studio/showcase-model-config';
import { prepareShowcaseGeometry } from '../src/components/texture-studio/prepare-showcase-geometry';
import { createSpherePreviewModel } from '../src/components/texture-studio/sphere-preview-model';
import { decodePreparedShowcaseModel } from '../src/components/texture-studio/prepared-showcase-model';
import { encodePreparedShowcaseModel } from './encode-prepared-showcase-model';

config({ path: '.env', quiet: true });
const args = new Map(
  process.argv.slice(2).map((argument) => {
    const [name, value = ''] = argument.split('=');
    return [name, value] as const;
  })
);
const outputFolder = resolve(
  args.get('--output') ?? join(tmpdir(), 'texture-prepared-showcase-models')
);
const currentShape = args.get('--shape') as ModelShape | undefined;
const originalMode = args.has('--original');
const shapes = [
  ...new Set([
    ...materialCategories.map((category) => category.shape),
    'plane',
  ]),
] as ModelShape[];

function assetFor(shape: ModelShape) {
  return shape === 'plane' || shape === 'sphere'
    ? shape
    : showcaseModels[shape].asset;
}

function hash(bytes: Uint8Array) {
  return createHash('sha256').update(bytes).digest('hex');
}

// 离线计算只读取几何和材质槽名，保留原始坐标、法线、UV、姿态及连线顺序。
function geometryGlb(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== 0x46546c67)
    throw new Error('源模型不是 GLB 文件');
  const jsonLength = view.getUint32(12, true);
  const source = JSON.parse(
    new TextDecoder().decode(bytes.subarray(20, 20 + jsonLength))
  );
  delete source.images;
  delete source.textures;
  delete source.samplers;
  source.materials = source.materials?.map((material: { name?: string }) => ({
    name: material.name,
  }));
  const json = new TextEncoder().encode(JSON.stringify(source));
  const paddedLength = Math.ceil(json.length / 4) * 4;
  const tail = bytes.subarray(20 + jsonLength);
  const output = new Uint8Array(20 + paddedLength + tail.length);
  const header = new DataView(output.buffer);
  header.setUint32(0, 0x46546c67, true);
  header.setUint32(4, 2, true);
  header.setUint32(8, output.length, true);
  header.setUint32(12, paddedLength, true);
  header.setUint32(16, 0x4e4f534a, true);
  output.fill(32, 20, 20 + paddedLength);
  output.set(json, 20);
  output.set(tail, 20 + paddedLength);
  return output.buffer;
}

async function loadGeometry(shape: Exclude<ModelShape, 'sphere' | 'plane'>) {
  const asset = assetFor(shape);
  const filename = join(outputFolder, `source-${asset}.glb`);
  let bytes: Uint8Array;
  try {
    bytes = await readFile(filename);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    if (shape === 'cube')
      bytes = await readFile(
        resolve('public/models/showcase/v1-namaqualand-boulder-03.glb')
      );
    else {
      const storage = new S3mini({
        endpoint: `${process.env.TEXTURE_R2_ENDPOINT!.replace(/\/$/, '')}/${process.env.TEXTURE_R2_BUCKET}`,
        accessKeyId: process.env.TEXTURE_R2_ACCESS_KEY_ID!,
        secretAccessKey: process.env.TEXTURE_R2_SECRET_ACCESS_KEY!,
        region: 'auto',
      });
      const source = await storage.getObjectArrayBuffer(
        `materials/showcase/v1-${asset}.glb`
      );
      if (!source) throw new Error(`源模型读取失败：${asset}`);
      bytes = new Uint8Array(source);
    }
    await writeFile(filename, bytes);
  }
  const { scene } = await new GLTFLoader().parseAsync(geometryGlb(bytes), '');
  const meshes: Mesh[] = [];
  scene.traverse((node) => {
    if (node instanceof Mesh) meshes.push(node);
  });
  return {
    scene,
    meshes,
    dispose: () => {
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        for (const material of [mesh.material].flat()) material.dispose();
      }
    },
  };
}

function digestGeometry(geometry: Mesh['geometry']) {
  const checksum = createHash('sha256');
  for (const [name, attribute] of Object.entries(geometry.attributes)) {
    checksum.update(name);
    checksum.update(
      new Uint8Array(
        attribute.array.buffer,
        attribute.array.byteOffset,
        attribute.array.byteLength
      )
    );
  }
  const indices = geometry.index!.array;
  checksum.update(
    new Uint8Array(indices.buffer, indices.byteOffset, indices.byteLength)
  );
  checksum.update(JSON.stringify(geometry.groups));
  return checksum.digest('hex');
}

async function buildOne(shape: ModelShape) {
  const started = performance.now();
  const selected = new MeshStandardMaterial();
  let preview: { model: Group; dispose: () => void };
  if (shape === 'sphere')
    preview = createSpherePreviewModel(selected, !originalMode);
  else if (shape === 'plane') {
    const segments = originalMode ? 1 : materialSurfaceSegments;
    const geometry = new PlaneGeometry(3.45, 3.45, segments, segments);
    geometry.setAttribute(
      'displacementWeight',
      new Float32BufferAttribute(
        new Float32Array(geometry.getAttribute('position').count).fill(1),
        1
      )
    );
    const mesh = new Mesh(geometry, selected);
    const model = new Group();
    model.add(mesh);
    preview = { model, dispose: () => geometry.dispose() };
  } else
    preview = prepareShowcaseGeometry(
      shape,
      selected,
      await loadGeometry(shape),
      !originalMode
    );
  const meshes = preview.model.children as Mesh[];
  for (const [index, mesh] of meshes.entries()) {
    if (!mesh.name) mesh.name = `${assetFor(shape)}-${index}`;
    mesh.userData.materialSlots ??= [true];
    mesh.geometry.computeBoundingBox();
    mesh.geometry.computeBoundingSphere();
  }
  const sourceChecksums = meshes.map((mesh) => digestGeometry(mesh.geometry));
  const buffer = await encodePreparedShowcaseModel(preview.model);
  const decoded = await decodePreparedShowcaseModel(
    buffer.buffer as ArrayBuffer
  );
  for (const [index, mesh] of decoded.entries()) {
    if (digestGeometry(mesh.geometry) !== sourceChecksums[index])
      throw new Error(`压缩前后几何不一致：${shape}/${mesh.name}`);
    if (
      JSON.stringify(mesh.materialSlots) !==
      JSON.stringify(meshes[index].userData.materialSlots)
    )
      throw new Error(`材质槽位不一致：${shape}/${mesh.name}`);
    mesh.geometry.dispose();
  }
  const mode = originalMode ? 'original' : 'current';
  const asset = assetFor(shape);
  const checksum = hash(buffer);
  const file = `prepared/v2/${asset}-${mode}-${checksum.slice(0, 16)}.bin`;
  const filename = join(outputFolder, `${asset}-${mode}.bin`);
  await writeFile(filename, buffer);
  const info = {
    shape,
    asset,
    mode,
    file,
    sha256: checksum,
    bytes: buffer.byteLength,
    vertices: meshes.reduce(
      (count, mesh) => count + mesh.geometry.getAttribute('position').count,
      0
    ),
    triangles: meshes.reduce(
      (count, mesh) => count + mesh.geometry.index!.count / 3,
      0
    ),
    seconds: Number(((performance.now() - started) / 1000).toFixed(2)),
    materialSlots: decoded.map((mesh) => mesh.materialSlots),
  };
  await writeFile(
    join(outputFolder, `${asset}-${mode}.json`),
    JSON.stringify(info)
  );
  console.log(JSON.stringify(info));
  preview.dispose();
  selected.dispose();
  return info;
}

async function runChild(shape: ModelShape, original: boolean) {
  const exitCode = await new Promise<number | null>((resolveExit, reject) => {
    const child = spawn(
      process.execPath,
      [
        '--max-old-space-size=3072',
        '--import',
        'tsx',
        fileURLToPath(import.meta.url),
        `--shape=${shape}`,
        `--output=${outputFolder}`,
        ...(original ? ['--original'] : []),
      ],
      { stdio: 'inherit' }
    );
    child.on('error', reject);
    child.on('exit', resolveExit);
  });
  if (exitCode !== 0)
    throw new Error(
      `预计算失败：${shape}/${original ? 'original' : 'current'}，退出码 ${exitCode}`
    );
}

async function buildAll() {
  const required = [
    'TEXTURE_R2_ENDPOINT',
    'TEXTURE_R2_BUCKET',
    'TEXTURE_R2_ACCESS_KEY_ID',
    'TEXTURE_R2_SECRET_ACCESS_KEY',
  ] as const;
  for (const name of required)
    if (!process.env[name]) throw new Error(`缺少 R2 配置：${name}`);
  const storage = new S3mini({
    endpoint: `${process.env.TEXTURE_R2_ENDPOINT!.replace(/\/$/, '')}/${process.env.TEXTURE_R2_BUCKET}`,
    region: 'auto',
    accessKeyId: process.env.TEXTURE_R2_ACCESS_KEY_ID!,
    secretAccessKey: process.env.TEXTURE_R2_SECRET_ACCESS_KEY!,
  });
  const uploadHeaders: Record<string, string> = {
    'cache-control': 'public, max-age=31536000, immutable',
    'content-encoding': 'gzip',
  };
  const manifest: Record<
    string,
    {
      current: {
        file: string;
        bytes: number;
        vertices: number;
        triangles: number;
      };
      original: {
        file: string;
        bytes: number;
        vertices: number;
        triangles: number;
      };
    }
  > = {};
  for (const shape of shapes) {
    const asset = assetFor(shape);
    const variants: Record<
      string,
      { file: string; bytes: number; vertices: number; triangles: number }
    > = {};
    for (const original of [false, true]) {
      const mode = original ? 'original' : 'current';
      const resultPath = join(outputFolder, `${asset}-${mode}.json`);
      let result: Awaited<ReturnType<typeof buildOne>>;
      try {
        result = JSON.parse(await readFile(resultPath, 'utf8'));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
        await runChild(shape, original);
        result = JSON.parse(await readFile(resultPath, 'utf8'));
      }
      const buffer = await readFile(join(outputFolder, `${asset}-${mode}.bin`));
      if (hash(buffer) !== result.sha256)
        throw new Error(`预计算文件校验失败：${asset}/${mode}`);
      const compressed = gzipSync(buffer, { level: 9 });
      const uploaded = await storage.putObject(
        `materials/${result.file}`,
        compressed,
        'application/octet-stream',
        undefined,
        uploadHeaders
      );
      if (!uploaded.ok)
        throw new Error(
          `R2 上传失败：${asset}/${mode}，HTTP ${uploaded.status}`
        );
      variants[mode] = {
        file: result.file,
        bytes: result.bytes,
        vertices: result.vertices,
        triangles: result.triangles,
      };
      console.log(
        `已保存到 R2：${asset}/${mode}，传输 ${(compressed.byteLength / 1048576).toFixed(2)} MB`
      );
    }
    manifest[asset] = variants as (typeof manifest)[string];
  }
  await writeFile(
    resolve('src/lib/textures/catalog/prepared-models.json'),
    JSON.stringify(manifest, null, 2) + '\n'
  );
  console.log(
    `已完成 ${shapes.length} 个模型，两种网格均逐项验证无损；目录：${outputFolder}`
  );
}

async function main() {
  await mkdir(outputFolder, { recursive: true });
  if (currentShape) {
    if (!shapes.includes(currentShape))
      throw new Error(`未使用的模型：${currentShape}`);
    await buildOne(currentShape);
  } else await buildAll();
}
main().catch((error) => {
  console.error(error instanceof Error ? error.message : '模型预计算失败');
  process.exitCode = 1;
});
