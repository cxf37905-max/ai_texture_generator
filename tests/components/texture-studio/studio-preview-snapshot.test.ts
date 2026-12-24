import { expect, it } from 'vitest';
import {
  studioPreviewSnapshot,
  type StudioSnapshot,
} from '@/components/texture-studio/studio-preview-snapshot';
import { studioMaterialDefaults } from '@/lib/textures/studio-material-profile';
import type { AiTextureMethod } from '@/lib/textures/ai-texture-types';

const selection: StudioSnapshot = {
  settings: { ...studioMaterialDefaults('wood'), brightness: 0.25 },
  category: 'wood',
  job: null,
  model: 'table',
  draft: 'metal',
  draftCategory: 'metal',
};

function completedSnapshot(method: AiTextureMethod): StudioSnapshot {
  return {
    ...selection,
    model: 'sphere',
    settings: { ...selection.settings, brightness: 0.5 },
    job: {
      id: `test-${method}`,
      method,
      status: 'completed',
      credits: method === 'photo' ? 200 : 100,
      category: 'wood',
    },
  };
}

it.each([
  'description',
  'image',
  'photo',
] as const)('%s 未生成时沿用选择区已应用的材质和调整，不显示空白区域', (method) => {
  const preview = studioPreviewSnapshot(method, { selection }, true);
  expect(preview).toEqual(selection);
  expect(preview.settings).toBe(selection.settings);
  expect(preview.job).toBeNull();
});

it('首次打开时四个入口都展示木箱，不替用户选择纹理', () => {
  for (const method of [
    'selection',
    'description',
    'image',
    'photo',
  ] as const) {
    expect(studioPreviewSnapshot(method, {}, false)).toEqual({
      settings: studioMaterialDefaults('wood'),
      category: 'wood',
      job: null,
      model: 'table',
      draft: null,
      draftCategory: 'wood',
    });
  }
});

it('登录后分别恢复三种生成方式自己的结果和模型选择', () => {
  const snapshots = {
    selection,
    description: completedSnapshot('description'),
    image: completedSnapshot('image'),
    photo: completedSnapshot('photo'),
  };
  for (const method of ['description', 'image', 'photo'] as const) {
    expect(studioPreviewSnapshot(method, snapshots, true)).toBe(
      snapshots[method]
    );
  }
  expect(studioPreviewSnapshot('selection', snapshots, true)).toBe(selection);
});

it('未登录时即使保留过 AI 结果，也只恢复选择区的公开展示', () => {
  const snapshots = {
    selection,
    description: completedSnapshot('description'),
    image: completedSnapshot('image'),
    photo: completedSnapshot('photo'),
  };
  for (const method of ['description', 'image', 'photo'] as const) {
    expect(studioPreviewSnapshot(method, snapshots, false)).toEqual(selection);
  }
});

it('另一种方式的结果和未完成的任务都不能替代当前方式的默认展示', () => {
  const wrongMethod = completedSnapshot('photo');
  expect(
    studioPreviewSnapshot('image', { selection, image: wrongMethod }, true)
  ).toEqual(selection);
  const pending = completedSnapshot('image');
  pending.job = { ...pending.job!, status: 'queued' };
  expect(
    studioPreviewSnapshot('image', { selection, image: pending }, true)
  ).toEqual(selection);
});
