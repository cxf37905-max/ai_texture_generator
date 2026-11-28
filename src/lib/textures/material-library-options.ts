import {
  materialCategories,
  type MaterialCategory,
} from './material-categories';
import { materialArtDirections } from './material-art-direction';
import { groupMaterialNames } from './material-list';
import type { MaterialId } from './material-presets';
import { sortCommonMaterials } from './material-common-order';

export interface MaterialLibraryOption {
  value: MaterialId;
  label: string;
  group: string;
  keywords: string[];
  category: MaterialCategory;
}

export function groupMaterialOptions(
  options: readonly MaterialLibraryOption[]
) {
  const partitions = Map.groupBy(
    options,
    (option) => `${option.category}:${option.group}`
  );
  return [...partitions.values()]
    .sort(
      (a, b) =>
        materialCategories.findIndex(
          (category) => category.id === a[0].category
        ) -
          materialCategories.findIndex(
            (category) => category.id === b[0].category
          ) ||
        materialArtDirections.findIndex((style) => style.label === a[0].group) -
          materialArtDirections.findIndex((style) => style.label === b[0].group)
    )
    .flatMap((partition) =>
      sortCommonMaterials(
        groupMaterialNames(
          partition.map((option) => ({ ...option, name: option.label }))
        ).map(({ name, variants }) => ({
          ...variants[0],
          label: name,
          variants: variants.map(({ value }) => value),
          keywords: variants.flatMap(({ keywords }) => keywords),
        }))
      )
    );
}
