import type { Material } from 'three';
import { aiPreviewModels } from '@/lib/textures/ai-preview-settings';
import { createShowcaseModel } from './material-showcase-model';

// 一套预览只保留每个模型一份几何数据，所有模型引用同一个材质。
export function createShowcaseModelCache(
  material: Material,
  root: string,
  modelsRoot: string
) {
  const models = new Map<string, ReturnType<typeof createShowcaseModel>>();
  function get(
    shape: Parameters<typeof createShowcaseModel>[0],
    subdivide = true
  ) {
    const key = `${shape}:${subdivide}`;
    let loading = models.get(key);
    if (!loading) {
      loading = createShowcaseModel(
        shape,
        material,
        root,
        subdivide,
        modelsRoot
      );
      models.set(key, loading);
      void loading.catch(() => models.delete(key));
    }
    return loading;
  }
  let preloading: Promise<void> | undefined;
  function preload(ready: (shape: string, success: boolean) => void) {
    preloading ??= (async () => {
      // 逐个下载和解码，在预览工作线程里处理，不占页面点击与滚动。
      for (const { id } of aiPreviewModels) {
        try {
          await get(id);
          ready(id, true);
        } catch {
          ready(id, false);
        }
      }
    })();
    return preloading;
  }
  return { get, preload };
}
