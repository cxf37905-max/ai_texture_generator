import type { MaterialArtDirection } from './material-art-direction';
import type { MaterialCategory } from './material-categories';

const subjects: [RegExp, string, MaterialCategory][] = [
  [/木|wood|timber|plank|oak|walnut/i, 'wood', 'wood'],
  [/砖|brick/i, 'brick', 'building'],
  [/石|stone|rock|granite|marble/i, 'stone', 'stone'],
  [/水泥|混凝土|concrete|cement/i, 'concrete', 'building'],
  [/灰泥|石膏|plaster|stucco/i, 'plaster', 'building'],
  [/瓦|roof|shingle|thatch/i, 'roof', 'building'],
  [/瓷砖|陶瓷|tile|ceramic|terracotta|clay/i, 'tile', 'building'],
  [/金属|铁|钢|metal|iron|steel/i, 'metal', 'metal'],
  [/黄铜|brass/i, 'brass', 'metal'],
  [/青铜|bronze/i, 'bronze', 'metal'],
  [/(?<!黄|青)铜|copper/i, 'copper', 'metal'],
  [/布|织|fabric|cloth|textile|knit/i, 'fabric', 'fabric'],
  [/毯|carpet|rug/i, 'carpet', 'fabric'],
  [/皮革|leather|suede/i, 'leather', 'leather'],
  [/塑料|plastic/i, 'plastic', 'plastic'],
  [/橡胶|rubber/i, 'rubber', 'plastic'],
  [/鳞|scale/i, 'scale', 'organic'],
  [/皮肤|skin/i, 'skin', 'organic'],
  [/毛皮|fur/i, 'fur', 'organic'],
  [/羽毛|feather/i, 'feather', 'organic'],
  [/头发|毛发|hair/i, 'hair', 'organic'],
  [/草|grass|meadow/i, 'grass', 'terrain'],
  [/树叶|叶片|leaves|foliage/i, 'leaves', 'terrain'],
  [/苔藓|moss/i, 'moss', 'terrain'],
  [/沙|sand|dune/i, 'sand', 'terrain'],
  [/泥|土壤|soil|mud|dirt/i, 'ground', 'terrain'],
  [/雪|snow/i, 'snow', 'terrain'],
  [/冰|ice/i, 'ice', 'terrain'],
  [/熔岩|火山|lava|volcanic/i, 'lava', 'terrain'],
  [/树皮|bark/i, 'bark', 'terrain'],
  [/纸|paper|cardboard/i, 'paper', 'paper'],
];

const details: [RegExp, string][] = [
  [/苔|moss/i, 'moss'],
  [/符文|rune|runic/i, 'runic'],
  [/龙|dragon/i, 'dragon'],
  [/橡木|oak/i, 'oak'],
  [/胡桃|walnut/i, 'walnut'],
  [/大理石|marble/i, 'marble'],
  [/花岗岩|granite/i, 'granite'],
  [/红|red/i, 'red'],
  [/黑|black/i, 'black'],
  [/白|white/i, 'white'],
  [/蓝|blue/i, 'blue'],
  [/绿|green/i, 'green'],
  [/旧|风化|weathered|aged|worn/i, 'weathered'],
  [/裂|crack/i, 'cracked'],
  [/粗糙|rough/i, 'rough'],
  [/光滑|smooth|polished/i, 'smooth'],
  [/锈|rust/i, 'rust'],
  [/黄铜|brass/i, 'brass'],
  [/青铜|bronze/i, 'bronze'],
  [/人字|herringbone/i, 'herringbone'],
  [/拼花|parquet/i, 'parquet'],
  [/枫木|maple/i, 'maple'],
  [/松木|pine/i, 'pine'],
  [/竹|bamboo/i, 'bamboo'],
  [/格子|checkered|checker/i, 'checker'],
  [/斜纹|twill/i, 'twill'],
  [/链甲|chainmail/i, 'chainmail'],
];

export function parseMaterialDescription(
  text: string,
  selectedStyle: MaterialArtDirection
) {
  let style = selectedStyle;
  if (/中世纪|medieval|tavern|timber.?frame/i.test(text)) style = 'medieval';
  else if (/风格化自然|stylized.?nature|cartoon.?forest/i.test(text))
    style = 'nature';
  else if (/魔兽|warcraft|奇幻|fantasy|符文|runic/i.test(text))
    style = 'fantasy';
  else if (/体素|voxel|minecraft|我的世界/i.test(text)) style = 'voxel';
  else if (/科幻|sci.?fi|spaceship/i.test(text)) style = 'sci-fi';
  else if (/守望|overwatch|堡垒之夜|fortnite|stylized.?pbr/i.test(text))
    style = 'stylized-pbr';
  else if (/写实|真实|realistic|photoreal/i.test(text)) style = 'realistic';

  const foundSubjects = subjects.filter(([pattern]) => pattern.test(text));
  const foundDetails = details
    .filter(([pattern]) => pattern.test(text))
    .map(([, term]) => term);
  const terms = foundSubjects.length
    ? [...new Set(foundSubjects.map(([, term]) => term))]
    : (text
        .toLowerCase()
        .match(/[a-z][a-z0-9_-]{2,}/g)
        ?.filter(
          (word) =>
            ![
              'realistic',
              'texture',
              'material',
              'please',
              'generate',
              'with',
              'style',
              'stylized',
              'make',
              'want',
              'some',
              'from',
              'this',
              'that',
            ].includes(word)
        ) ?? []);
  const category = foundSubjects[0]?.[2] ?? 'building';
  return { style, terms, details: foundDetails, category };
}
