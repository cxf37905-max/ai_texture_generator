import { track } from '@/operations/track';
import type { useAiTextureGeneration } from './use-ai-texture-generation';
import type { TextureLoginDraft } from '@/lib/textures/texture-login-draft';
import { registerExternalMaterial } from '@/lib/textures/external-materials';
import type { LibraryMaterial } from '@/lib/textures/library-material';
import { materialCategoryFor } from '@/lib/textures/material-category';
import { groupMaterialOptions } from '@/lib/textures/material-library-options';
import {
  artDirectionForMaterial,
  materialArtDirections,
} from '@/lib/textures/material-art-direction';
import {
  materialDisplayName,
  pickMaterialVariant,
} from '@/lib/textures/material-list';
import { useEffect, useId, useMemo, useState } from 'react';
import useSWR from 'swr';
import {
  availableMaterialPresets,
  type MaterialId,
} from '@/lib/textures/material-presets';
import {
  type MaterialCategory,
  materialCategories,
} from '@/lib/textures/material-categories';
import { TextureCombobox } from './texture-combobox';
import { TextureGenerateButton } from './texture-generate-button';
import {
  TextureGenerationInput,
  generationMethods,
  type GenerationMethod,
} from './texture-generation-input';

const searchNames: Record<string, string> = {
  Wood: 'wood grain 木材 木纹',
  'Brick & Block': 'brick masonry wall mortar 砖墙 砌块',
  'Stone & Rock': 'rock stone 石材 岩石',
  'Tile & Ceramic': 'tile ceramic porcelain mosaic 瓷砖 陶瓷 马赛克',
  'Concrete & Terrazzo': 'cement concrete terrazzo 水泥 混凝土 水磨石',
  'Plaster, Paint & Wallpaper':
    'wall stucco plaster wallpaper 灰泥 石膏 墙纸 墙漆',
  Metal: 'metal steel rust brass industrial 金属 钢铁 拉丝 铁锈',
  'Fabric & Woven': 'textile cloth weave fabric carpet 布料 织物 地毯 编织',
  Leather: 'leather suede hide 皮革 麂皮',
  'Skin & Scales': 'skin scales reptile creature 皮肤 鳞片 生物',
  'Coat & Feathers': 'fur coat feathers animal 动物 短毛 羽毛',
  'Plastic, Rubber & Composites': 'plastic rubber polymer foam 塑料 橡胶 泡沫',
  'Natural Ground':
    'landscape terrain soil sand grass 地形 地面 泥土 草地 沙地 雪地',
  'Road, Paving & Roof':
    'road asphalt cobblestone roof 道路 沥青 铺路 屋顶 瓦片',
  'Paper & Packaging': 'paper board packaging 纸张 纸板 包装',
  Organic: 'leaves nature organic leaves shell 植物 叶片 贝壳',
  'Sci-fi, Fantasy & Patterns':
    'sci-fi scifi fantasy industrial 科幻 奇幻 图案',
};

const materialSearchNames: Record<string, string> = {
  wood: 'oak oak floor 橡木 地板',
  Wood049: '橡木',
  WoodFloor034: '人字拼 地板',
  Bricks001: '红砖',
  'stone-wall': '石墙 旧石墙',
  Marble012: '大理石',
  Marble016: '大理石',
  Granite002A: '花岗岩',
  Ice003: '冰面 冰块',
  Snow014: '冰面 结霜',
};

const materialOptions = availableMaterialPresets.map((preset) => ({
  value: preset.id,
  label: preset.displayName ?? materialDisplayName(preset.name),
  group: materialArtDirections.find(
    (style) => style.id === artDirectionForMaterial(preset.id)
  )!.label,
  category: materialCategoryFor(
    preset.name,
    preset.family,
    'keywords' in preset ? preset.keywords : preset.description
  ),
  keywords: [
    searchNames[preset.family] ?? '',
    materialSearchNames[preset.id] ?? '',
    'keywords' in preset ? preset.keywords : preset.description,
  ],
}));
export function TextureLibrary({
  loadCatalog,
  selectedId,
  portalContainer,
  materialCategory,
  selectMaterial,
  generate,
  generating,
  method,
  changeMethod,
  ai,
  loginDraft,
}: {
  loadCatalog: boolean;
  portalContainer?: HTMLElement | null;
  selectedId: MaterialId | null;
  materialCategory: MaterialCategory;
  selectMaterial: (id: MaterialId, category: MaterialCategory) => void;
  generate: (material: MaterialId) => void;
  generating: boolean;
  method: GenerationMethod;
  changeMethod: (method: GenerationMethod) => void;
  ai: ReturnType<typeof useAiTextureGeneration>;
  loginDraft?: TextureLoginDraft;
}) {
  const methodGroupId = useId();
  const [missingSelection, setMissingSelection] = useState(false);
  useEffect(() => {
    const button = document.querySelector<
      HTMLButtonElement & { earlySelectionClick?: boolean }
    >('#generator .material-choice .studio-generate');
    if (button?.earlySelectionClick) {
      delete button.earlySelectionClick;
      setMissingSelection(true);
    }
  }, []);
  const { data: catalog, error: catalogError } = useSWR<{
    materials: LibraryMaterial[];
  }>(
    loadCatalog ? '/api/texture-catalog?variants=1&names=5' : null,
    async (url: string) => {
      const response = await fetch(url);
      if (!response.ok)
        throw new Error(
          `Failed to load the material catalog (${response.status}).`
        );
      const catalog = await response.json();
      if (!Array.isArray(catalog.materials))
        throw new Error('Invalid material catalog format.');
      return catalog;
    },
    {
      revalidateOnFocus: false,
      revalidateIfStale: false,
      shouldRetryOnError: false,
    }
  );
  const { materials, categories } = useMemo(() => {
    const external = (catalog?.materials ?? []).map((preset) => ({
      value: preset.id,
      label: preset.displayName ?? preset.name,
      group: materialArtDirections.find(
        (style) => style.id === preset.direction
      )!.label,
      keywords: [preset.keywords, searchNames[preset.family] ?? ''],
      category: materialCategoryFor(
        preset.name,
        preset.family,
        preset.keywords
      ),
    }));
    const materials = groupMaterialOptions([...materialOptions, ...external]);
    return {
      materials,
      categories: materialCategories.map(({ id, label }) => ({
        id,
        label,
        options: materials.filter((option) => option.category === id),
      })),
    };
  }, [catalog]);
  function selectCatalogMaterial(id: MaterialId, category: MaterialCategory) {
    setMissingSelection(false);
    const external = catalog?.materials.find((preset) => preset.id === id);
    if (external)
      registerExternalMaterial({
        ...external,
        name: external.name,
      });
    selectMaterial(id, category);
  }
  function generateFromGroup() {
    if (!selectedId) {
      setMissingSelection(true);
      return;
    }
    const options =
      categories.find(({ id }) => id === materialCategory)?.options ??
      materials;
    const group = options.find(({ variants }) => variants.includes(selectedId));
    const material = pickMaterialVariant(group?.variants ?? [selectedId]);
    const external = catalog?.materials.find(({ id }) => id === material);
    if (external)
      registerExternalMaterial({
        ...external,
        name: external.name,
        displayName: group?.label ?? external.displayName,
      });
    generate(material);
    track('free');
  }
  return (
    <aside className="material-library" aria-label="Texture generation">
      <fieldset className="generation-methods" aria-label="Generation method">
        <legend className="panel-heading generation-method-heading">
          Generation Method
        </legend>
        <div className="generation-method-options">
          {generationMethods.map(({ id, label }) => (
            <label key={id} className="direction-option">
              <input
                type="radio"
                name={methodGroupId}
                checked={method === id}
                onChange={() => {
                  setMissingSelection(false);
                  changeMethod(id);
                }}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="generation-content">
        {method === 'selection' && (
          <>
            {catalogError && (
              <output className="catalog-status">
                The expanded library is temporarily unavailable.
              </output>
            )}
            <section
              className="material-choice"
              aria-label="Generate by selection"
            >
              <div className="panel-heading material-section-heading">
                <span>TEXTURE</span>
              </div>
              <div className="material-pickers">
                <fieldset
                  className="material-category-list"
                  aria-label="Texture categories"
                >
                  {categories.map(({ id, label, options }) => (
                    <TextureCombobox
                      loading={!catalog && !catalogError}
                      portalContainer={portalContainer}
                      key={id}
                      label={label}
                      placeholder="Search this category…"
                      value={
                        selectedId && materialCategory === id
                          ? (options.find(({ variants }) =>
                              variants.includes(selectedId)
                            )?.value ?? selectedId)
                          : undefined
                      }
                      options={options}
                      category={{
                        active: !!selectedId && materialCategory === id,
                      }}
                      onChange={(idValue) => selectCatalogMaterial(idValue, id)}
                    />
                  ))}
                </fieldset>
              </div>
              {missingSelection && !selectedId && (
                <p className="texture-selection-error" role="alert">
                  Please select a texture first.
                </p>
              )}
              <TextureGenerateButton
                cost={0}
                status={generating ? 'generating' : 'ready'}
                onClick={generateFromGroup}
                disabled={generating}
              />
            </section>
          </>
        )}
        {generationMethods.map(({ id }) =>
          id === 'selection' ? null : (
            <TextureGenerationInput
              key={`${id}:${loginDraft?.method === id ? 'restored' : 'new'}`}
              method={id}
              active={method === id}
              generation={ai}
              portalContainer={portalContainer}
              initialDraft={loginDraft?.method === id ? loginDraft : undefined}
            />
          )
        )}
      </div>
    </aside>
  );
}
