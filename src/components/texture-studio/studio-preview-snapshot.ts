import type { AiTextureJob } from '@/lib/textures/ai-texture-types';
import type { AiPreviewModel } from '@/lib/textures/ai-preview-settings';
import type { MaterialCategory } from '@/lib/textures/material-categories';
import type {
  MaterialId,
  MaterialSettings,
} from '@/lib/textures/material-presets';
import { studioMaterialDefaults } from '@/lib/textures/studio-material-profile';
import type { GenerationMethod } from './texture-generation-input';

export interface StudioSnapshot {
  settings: MaterialSettings;
  category: MaterialCategory;
  job: AiTextureJob | null;
  model: AiPreviewModel;
  draft: MaterialId | null;
  draftCategory: MaterialCategory;
}

export function studioPreviewSnapshot(
  method: GenerationMethod,
  snapshots: Partial<Record<GenerationMethod, StudioSnapshot>>,
  signedIn: boolean
): StudioSnapshot {
  const selection: StudioSnapshot = snapshots.selection ?? {
    settings: studioMaterialDefaults('wood'),
    category: 'wood',
    job: null,
    model: 'table',
    draft: null,
    draftCategory: 'wood',
  };
  if (method === 'selection') return selection;
  const previous = snapshots[method];
  if (
    signedIn &&
    previous?.job?.status === 'completed' &&
    previous.job.method === method
  )
    return previous;
  // 没有该方式的生成结果时，与“从选择生成”共用默认展示。
  return { ...selection, job: null, model: 'table' };
}
