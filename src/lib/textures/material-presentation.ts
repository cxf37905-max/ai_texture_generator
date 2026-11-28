import {
  getMaterialPreset,
  type MaterialId,
  type ModelShape,
} from './material-presets';
import {
  materialCategories,
  type MaterialCategory,
} from './material-categories';
import { materialCategoryFor } from './material-category';

export function materialPresentation(id: MaterialId): {
  shape: ModelShape;
  category: MaterialCategory;
} {
  const preset = getMaterialPreset(id);
  const category =
    ('category' in preset ? preset.category : undefined) ??
    materialCategoryFor(
      preset.name,
      preset.family,
      'keywords' in preset ? preset.keywords : preset.description
    );
  return {
    shape: materialCategories.find((entry) => entry.id === category)!.shape,
    category,
  };
}
