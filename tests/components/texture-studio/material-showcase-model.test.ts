import { beforeEach, expect, it, vi } from 'vitest';
import {
  BufferGeometry,
  Float32BufferAttribute,
  MeshBasicMaterial,
  Group,
  Mesh,
} from 'three';
import { materialCategories } from '@/lib/textures/material-categories';
import { showcaseModels } from '@/components/texture-studio/showcase-model-config';
const fixtures = vi.hoisted(() => ({
  read: vi.fn(),
  load: vi.fn(),
  subdivide: vi.fn(),
}));
vi.mock('@/components/texture-studio/read-prepared-showcase-model', () => ({
  readPreparedShowcaseModel: fixtures.read,
}));
vi.mock('@/components/texture-studio/open-preview-model', () => ({
  loadOpenModel: fixtures.load,
}));
vi.mock('@/components/texture-studio/subdivide-texture-surface', () => ({
  subdivideTextureSurface: fixtures.subdivide,
}));
import { createShowcaseModel } from '@/components/texture-studio/material-showcase-model';

function preparedMesh(materialSlots = [true]) {
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    'position',
    new Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3)
  );
  geometry.setIndex([2, 0, 1]);
  return { name: 'surface', geometry, materialSlots };
}
beforeEach(() => {
  vi.clearAllMocks();
  fixtures.read.mockImplementation(async () => [preparedMesh()]);
  fixtures.load.mockImplementation(async () => ({
    meshes: [],
    dispose: vi.fn(),
  }));
});
it('有机表面读取真实牛头的预计算文件', async () => {
  const selected = new MeshBasicMaterial();
  const preview = await createShowcaseModel(
    'creature',
    selected,
    'https://assets.invalid/'
  );
  expect(fixtures.read).toHaveBeenCalledWith(
    'https://assets.invalid/',
    'bull-head',
    true
  );
  preview.dispose();
  selected.dispose();
});
it.each([
  ...new Set(materialCategories.map((category) => category.shape)),
])('在用模型 %s 只读取预计算文件，不现场细分', async (shape) => {
  const selected = new MeshBasicMaterial();
  const result = await createShowcaseModel(
    shape,
    selected,
    'https://assets.invalid/'
  );
  const asset = shape === 'sphere' ? 'sphere' : showcaseModels[shape].asset;
  expect(fixtures.read).toHaveBeenCalledWith(
    'https://assets.invalid/',
    asset,
    true
  );
  expect(fixtures.load).toHaveBeenCalledTimes(
    asset === 'storage-chest' ? 1 : 0
  );
  expect(fixtures.subdivide).not.toHaveBeenCalled();
  expect((result.model.children[0] as Mesh).material).toBe(selected);
  expect([...(result.model.children[0] as Mesh).geometry.index!.array]).toEqual(
    [2, 0, 1]
  );
  result.dispose();
  selected.dispose();
});
it('无细分对比读取原网格文件，保留模型原来的朝向', async () => {
  const material = new MeshBasicMaterial();
  const preview = await createShowcaseModel(
    'wall',
    material,
    'https://assets.invalid/',
    false
  );
  expect(fixtures.read).toHaveBeenCalledWith(
    'https://assets.invalid/',
    'versailles-pedestal',
    false
  );
  expect(preview.model.rotation.y).toBe(0.28);
  preview.model.rotation.y = 1;
  preview.resetRotation();
  expect(preview.model.rotation.y).toBe(0.28);
  preview.dispose();
  material.dispose();
});
it('箱子和锁扣并行加载，非贴图槽位继续使用原始材质', async () => {
  fixtures.read.mockResolvedValue([preparedMesh([true, false])]);
  const selected = new MeshBasicMaterial();
  const original = new MeshBasicMaterial();
  const hardware = new MeshBasicMaterial();
  const surface = new Mesh(new BufferGeometry(), [original, hardware]);
  surface.name = 'surface';
  const dispose = vi.fn();
  fixtures.load.mockResolvedValue({
    scene: new Group(),
    meshes: [surface],
    dispose,
  });
  const pending = createShowcaseModel(
    'table',
    selected,
    'https://assets.invalid/'
  );
  expect(fixtures.read).toHaveBeenCalledTimes(1);
  expect(fixtures.load).toHaveBeenCalledTimes(1);
  const preview = await pending;
  expect((preview.model.children[0] as Mesh).material).toEqual([
    selected,
    hardware,
  ]);
  expect(fixtures.load).toHaveBeenCalledTimes(1);
  preview.dispose();
  expect(dispose).toHaveBeenCalledOnce();
  selected.dispose();
  original.dispose();
  hardware.dispose();
});
it('木箱几何数据出错时释放已下载的锁扣', async () => {
  const dispose = vi.fn();
  fixtures.read.mockRejectedValue(new Error('HTTP 503'));
  fixtures.load.mockResolvedValue({ meshes: [], dispose });
  const selected = new MeshBasicMaterial();
  await expect(
    createShowcaseModel('table', selected, 'https://assets.invalid/')
  ).rejects.toThrow('HTTP 503');
  expect(dispose).toHaveBeenCalledOnce();
  selected.dispose();
});
it('文件下载失败时明确报错，不退回现场重算', async () => {
  fixtures.read.mockRejectedValue(new Error('HTTP 503'));
  const material = new MeshBasicMaterial();
  await expect(
    createShowcaseModel('clothing', material, 'https://assets.invalid/')
  ).rejects.toThrow('HTTP 503');
  expect(fixtures.subdivide).not.toHaveBeenCalled();
  material.dispose();
});
