import type { MaterialCategory } from './material-categories';

export function materialCategoryFor(
  name: string,
  family: string,
  keywords = ''
): MaterialCategory {
  const title = name.toLowerCase();
  const description = `${name} ${keywords}`.toLowerCase();
  // 先识别名称中明确的原料，避免来源把所有带 metallic 图的素材都标成金属。
  if (/leather|suede|alcantara|皮革|麂皮/.test(title)) return 'leather';
  if (
    /fabric|cloth|textile|knit|denim|wool|cotton|linen|velvet|silk|carpet|tatami|rug\b|布料/.test(
      title
    )
  )
    return 'fabric';
  if (
    /skin|reptile|dragon.?scale|crocodile|snake|feather|\bfur\b|\bhair\b|flesh|muscle|\bbones?\b|brain|intestine|皮肤|鳞片/.test(
      title
    ) &&
    !/\b(?:bricks?|tiles?|marble|parquet|paving|concrete|cement)\b/.test(title)
  )
    return 'organic';
  if (/paper|cardboard|纸张|纸板/.test(title)) return 'paper';
  if (
    /plastic|rubber|styrofoam|acoustic.?foam|carbon.?fiber|塑料|橡胶/.test(
      title
    )
  )
    return 'plastic';
  if (/glass|玻璃/.test(title)) return 'glass';
  if (
    /wood|timber|plank|parquet|veneer|plywood|bamboo|bark|rattan|wicker|cork|木纹|木材/.test(
      title
    )
  )
    return 'wood';
  if (
    /steel|iron|copper|brass|bronze|alumini?um|metal|chainmail|金属/.test(title)
  )
    return 'metal';
  if (
    /brick|concrete|cement|plaster|stucco|tiling|tile|ceramic|porcelain|clay|gypsum|terrazzo|masonry|paving|pavement|cobble|asphalt|roof|wallpaper|building.?facade/.test(
      title
    )
  )
    return 'building';
  if (
    /terrain|ground|grass|soil|mud|dirt|sand\b|snow|ice\b|water|lava|gravel|leaves|leaf|foliage|moss|forest|cactus|地形/.test(
      title
    )
  )
    return 'terrain';
  if (
    /stone|rock|marble|granite|agate|slate|travertine|cliff|boulder|pebble|crystal|石材/.test(
      title
    )
  )
    return 'stone';
  if (/\bherringbone\b/.test(title)) {
    if (/concrete|cement|stone|rock|paving|pavement/.test(description))
      return 'building';
  }
  switch (family) {
    case 'Metal':
      return 'metal';
    case 'Fabric & Woven':
      return 'fabric';
    case 'Leather':
      return 'leather';
    case 'Wood':
      return 'wood';
    case 'Paper & Packaging':
      return 'paper';
    case 'Plastic, Rubber & Composites':
      return 'plastic';
    case 'Skin & Scales':
    case 'Coat & Feathers':
      return 'organic';
    case 'Natural Ground':
      return 'terrain';
    case 'Glass, Ice & Water':
      return /glass/.test(description) ? 'glass' : 'terrain';
    case 'Brick & Block':
    case 'Tile & Ceramic':
    case 'Concrete & Terrazzo':
    case 'Plaster, Paint & Wallpaper':
    case 'Road, Paving & Roof':
      return 'building';
    case 'Stone & Rock':
      return 'stone';
    default:
      if (/rattan|wicker|bamboo|wood|bark/.test(description)) return 'wood';
      if (/cloth|fabric|weave|woven|textile/.test(description)) return 'fabric';
      if (/foam|rubber|plastic/.test(description)) return 'plastic';
      if (
        /leaf|leaves|foliage|plant|grass|ground|soil|sand|moss|snow|ice|water|lava/.test(
          description
        )
      )
        return 'terrain';
      if (
        /skin|flesh|fur|hair|food|fruit|cheese|beef|cookie|candy|apple|meat/.test(
          description
        )
      )
        return 'organic';
      return 'other';
  }
}
