const colors = [
  'black',
  'white',
  'blue',
  'red',
  'green',
  'grey',
  'gray',
  'brown',
  'beige',
  'yellow',
  'orange',
  'pink',
  'purple',
];

export function readableMaterialName(name: string, tags: readonly string[]) {
  if (!/^[a-z ]+\s*\d+[a-z]?$/i.test(name)) return name;
  const words = new Set(tags.map((tag) => tag.toLowerCase()));
  const foundColors = colors.filter((color) => words.has(color)).slice(0, 2);
  const color =
    foundColors.length === 2
      ? `${foundColors[0]}-and-${foundColors[1]}`
      : foundColors[0];
  const pattern = words.has('stripes')
    ? 'striped'
    : words.has('diamond')
      ? 'diamond-pattern'
      : words.has('checker') || words.has('checkered')
        ? 'checkered'
        : words.has('herringbone')
          ? 'herringbone'
          : words.has('hexagonal')
            ? 'hexagonal'
            : '';
  const finish = [
    'weathered',
    'rusted',
    'rusty',
    'cracked',
    'damaged',
    'polished',
    'rough',
    'smooth',
    'painted',
    'woven',
    'mossy',
    'wet',
    'dry',
    'dark',
    'light',
    'old',
    'rustic',
    'medieval',
    'modern',
    'clean',
    'flat',
  ].find((word) => words.has(word));
  const species = [
    'oak',
    'walnut',
    'pine',
    'bamboo',
    'cotton',
    'wool',
    'denim',
    'linen',
    'leather',
    'steel',
    'copper',
    'brass',
    'granite',
    'marble',
    'limestone',
    'sandstone',
  ].find((word) => words.has(word));
  const base = name
    .replace(/\s*\d+[a-z]?$/i, '')
    .trim()
    .toLowerCase();
  const generic = [
    'wood',
    'wood floor',
    'woodfloor',
    'bark',
    'fabric',
    'metal',
    'rock',
    'stone',
  ];
  const noun =
    species && generic.includes(base) && !base.includes(species)
      ? `${species} ${base}`
      : base;
  const condition = color === 'black' && finish === 'dark' ? undefined : finish;
  const label = (pattern ? [color, pattern, noun] : [condition, color, noun])
    .filter(Boolean)
    .join(' ');
  if (label === base) return `${base[0].toUpperCase()}${base.slice(1)} sample`;
  return label[0].toUpperCase() + label.slice(1);
}
