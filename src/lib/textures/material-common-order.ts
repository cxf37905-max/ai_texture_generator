import type { MaterialCategory } from './material-categories';

type MaterialTypeRule = readonly [
  priority: number,
  pattern: RegExp,
  generic?: number,
];

// 先匹配明确的类型，最后才匹配宽泛名称；数值决定同一风格内的展示顺序。
const materialTypeRules: Record<MaterialCategory, readonly MaterialTypeRule[]> =
  {
    building: [
      [
        0,
        /\b(?:stone|rock|sandstone|limestone|slate|granite)\b.*\b(?:bricks?|blocks?|wall|masonry)\b|\b(?:bricks?|blocks?|wall)\b.*\bstone\b|石砖|石墙/i,
      ],
      [1, /\bbrick(?:s|work)?\b|红砖|砖墙/i],
      [2, /\b(?:tiles?|tiling|ceramic|porcelain|mosaic)\b|瓷砖|陶瓷/i],
      [3, /\b(?:concrete|cement)\b|混凝土|水泥/i],
      [3, /\bterrazzo\b|水磨石/i, 1],
      [4, /\b(?:plaster|stucco|gypsum|paint|painted wall)\b|灰泥|石膏|墙漆/i],
      [5, /\b(?:paving|pavers?|cobble(?:stone)?s?|pavement)\b|铺路石/i],
      [6, /\b(?:asphalt|tarmac|road)\b|沥青/i],
      [7, /\b(?:roof|roofing|shingles?)\b|屋瓦|屋顶/i],
      [8, /\bwallpaper\b|墙纸/i],
    ],
    stone: [
      [0, /\bmarble\b|大理石/i],
      [1, /\bgranite\b|花岗岩/i],
      [2, /\bsandstone\b|砂岩/i],
      [3, /\blimestone\b|石灰岩/i],
      [4, /\bslate\b|板岩/i],
      [5, /\btravertine\b|洞石/i],
      [7, /\b(?:crystal|agate|gemstone|onyx)\b|水晶|玛瑙/i],
      [6, /\b(?:stone|rock|boulder|cliff|pebble)s?\b|岩石|岩壁|卵石/i],
    ],
    terrain: [
      [0, /\b(?:soil|dirt|mud|earth)\b|泥土|泥地/i],
      [1, /\b(?:grass|lawn|turf)\b|草地/i],
      [2, /\bsand\b|沙地|沙漠/i],
      [3, /\b(?:gravel|pebbles|rubble)\b|碎石/i],
      [4, /\bsnow\b|雪地/i],
      [5, /\bmoss\b|苔藓/i],
      [6, /\b(?:leaves|leaf|foliage|forest)\b|落叶/i],
      [7, /\b(?:ice|frost)\b|冰面/i],
      [8, /\b(?:water|ripples|waves)\b|水面/i],
      [9, /\b(?:lava|volcanic)\b|熔岩/i],
      [0, /\bground\b|地面/i, 1],
    ],
    wood: [
      [1, /\b(?:floor(?:ing)?|parquet|decking)\b|wood.?tile|木地板|拼花/i],
      [3, /\b(?:plywood|chipboard|particleboard|osb|mdf)\b|胶合板|刨花板/i],
      [2, /\b(?:logs?|trunks?|end.?grain)\b|原木/i],
      [5, /\b(?:rattan|wicker|bamboo)\b|藤编|竹/i],
      [6, /\b(?:bark|cork)\b|树皮|软木/i],
      [
        0,
        /\b(?:wood(?:en)?|timber|planks?|boards?|oak|pine|walnut|birch|cedar|mahogany|ash|beech)\b|木板|木纹/i,
      ],
    ],
    metal: [
      [0, /\b(?:steel|iron)\b|钢|铁/i],
      [1, /\balumini?um\b|铝/i],
      [3, /\bbrass\b|黄铜/i],
      [4, /\bbronze\b|青铜/i],
      [2, /\bcopper\b|铜/i],
      [5, /\bgold\b|黄金/i],
      [6, /\bsilver\b|白银/i],
      [7, /\b(?:chrome|chromium|zinc|tin|titanium)\b|铬|锌|锡|钛/i],
      [0, /\bmetal(?:lic)?\b|金属/i, 1],
    ],
    fabric: [
      [0, /\bcotton\b|棉布/i],
      [1, /\blinen\b|亚麻/i],
      [2, /\b(?:denim|jeans)\b|牛仔/i],
      [3, /\b(?:knit(?:ted)?|jersey)\b|针织/i],
      [4, /\b(?:velvet|velour|fleece)\b|绒布/i],
      [5, /\b(?:silk|satin)\b|丝绸|缎/i],
      [6, /\b(?:wool|tweed|felt)\b|羊毛|毛呢/i],
      [7, /\b(?:canvas|burlap|jute)\b|帆布|粗麻/i],
      [8, /\b(?:carpet|rug|tatami)\b|地毯/i],
      [0, /\b(?:fabric|cloth|textile|woven|weave)\b|布料|织物/i, 1],
    ],
    leather: [
      [3, /\b(?:suede|alcantara|nubuck)\b|麂皮/i],
      [5, /\b(?:embossed|crocodile|snake|alligator|quilted)\b|压花|鳄鱼|蛇纹/i],
      [1, /\b(?:pebbled|grainy|grained|grain)\b|颗粒/i],
      [2, /\b(?:worn|weathered|cracked|aged)\b|磨损|旧皮革/i],
      [0, /\bleather\b|皮革/i],
    ],
    plastic: [
      [1, /\b(?:rubber|tyre|tire)\b|橡胶/i],
      [2, /\b(?:foam|styrofoam|polystyrene)\b|泡沫/i],
      [
        3,
        /\b(?:composite|carbon.?fi(?:ber|bre)|fibreglass|fiberglass)\b|复合材料|碳纤维/i,
      ],
      [0, /\b(?:plastic|polymer|pvc|polyethylene|polypropylene|abs)\b|塑料/i],
    ],
    paper: [
      [3, /\bcorrugated\b|瓦楞/i],
      [1, /\bkraft\b|牛皮纸/i],
      [2, /\b(?:cardboard|paperboard|carton)\b|纸板|纸箱/i],
      [0, /\bpaper\b|纸张|白纸/i],
    ],
    glass: [
      [1, /\b(?:frosted|frosting|matte|etched)\b|磨砂/i],
      [2, /\b(?:stained|colored|coloured|tinted)\b|彩色/i],
      [3, /\b(?:patterned|ribbed|fluted|textured)\b|压花|条纹/i],
      [0, /\bglass\b|玻璃/i],
    ],
    organic: [
      [1, /\b(?:scales?|reptile|crocodile|snake|lizard)\b|鳞片/i],
      [0, /\bhuman\b.*\bskin\b|\bskin\b.*\bhuman\b|人皮肤|人体皮肤/i],
      [0, /\bskin\b|皮肤/i, 1],
      [2, /\b(?:fur|hair|feathers?)\b|毛发|羽毛/i],
      [3, /\b(?:bones?|horn|ivory)\b|骨|角质/i],
      [4, /\b(?:flesh|muscle|meat)\b|肉质/i],
      [5, /\bshells?\b|贝壳/i],
    ],
    other: [
      [0, /\b(?:rope|cord)\b|绳/i],
      [1, /\bnet\b|网/i],
      [2, /\bsponge\b|海绵/i],
      [3, /\b(?:wax|candle)\b|蜡/i],
      [4, /\bhoneycomb\b|蜂窝/i],
      [5, /\b(?:plain|solid|smooth|matte)\b|纯色|素面/i],
    ],
  };

const specialPurpose =
  /\bacoustic\b|\bsound.?proof\b|\bsound.?absorbing\b|\billusion\b|\boptical\b|\b3d\b|\bpyramids?\b|\begg.?crate\b|\bgenerator\b|吸音|声学|幻觉|金字塔/i;
const variationWords =
  /\b(?:worn|weathered|aged|old|damaged|cracked|chipped|mossy|moss|rusty|rusted|rust|stained|dirty|broken|peeling|rotting|torn|burnt|eroded|crumbling|patched|battered|scuffed|shattered|alien|exposed|ornate|decorative|geometric|herringbone|chevron|mosaic|hexagonal|embossed)\b|磨损|裂纹|苔藓|破损|锈蚀/g;

const deferredBuildingMaterials = new Set([
  'external:ph_white_sandstone_bricks_03',
  'external:ph_brick_4',
  'external:gl_Porcelain_001',
  'plaster',
]);

export function sortCommonMaterials<
  T extends { label: string; category: MaterialCategory; value?: string },
>(options: readonly T[]): T[] {
  const ranked = options
    .map((option) => {
      const type = materialTypeRules[option.category].find(([, pattern]) =>
        pattern.test(option.label)
      );
      return {
        option,
        type: type?.[0] ?? 99,
        generic: type?.[2] ?? 0,
        special: Number(
          specialPurpose.test(option.label) ||
            (option.category === 'metal' &&
              /\b(?:marble|granite|porcelain|wood|fabric)\b/i.test(
                option.label
              ))
        ),
        variations: option.label.match(variationWords)?.length ?? 0,
        words: option.label.trim().split(/\s+/).length,
        deferred: Number(
          option.category === 'building' &&
            deferredBuildingMaterials.has(option.value ?? '')
        ),
      };
    })
    .sort(
      (a, b) =>
        a.deferred - b.deferred ||
        a.special - b.special ||
        a.type - b.type ||
        a.variations - b.variations ||
        a.generic - b.generic ||
        a.words - b.words ||
        a.option.label.localeCompare(b.option.label, 'en')
    );
  if (ranked[0]?.option.category === 'stone') {
    const ordinary = ranked.filter((row) => !row.special);
    const types = [...Map.groupBy(ordinary, (row) => row.type).values()];
    const mixed: T[] = [];
    const rounds = Math.max(0, ...types.map((group) => group.length));
    // 每种石材依次取一款，保持固定顺序，避免大理石挤满列表前部。
    for (let index = 0; index < rounds; index++)
      for (const group of types)
        if (group[index]) mixed.push(group[index].option);
    return [
      ...mixed,
      ...ranked.filter((row) => row.special).map((row) => row.option),
    ];
  }
  const featuredTypes = new Set<number>();
  const featured: T[] = [];
  const remaining: T[] = [];
  for (const row of ranked) {
    // 每种常见类型先放一款代表，避免几十款同类挤满列表开头。
    if (
      !row.deferred &&
      !row.special &&
      row.type < 5 &&
      !featuredTypes.has(row.type)
    ) {
      featuredTypes.add(row.type);
      featured.push(row.option);
    } else remaining.push(row.option);
  }
  return [...featured, ...remaining];
}
