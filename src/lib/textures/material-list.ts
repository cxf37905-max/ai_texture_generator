export function materialDisplayName(name: string): string {
  return name
    .replace(/(?:[\s·#_-]*\d+\s*[a-z]?)+$/i, '')
    .replace(/\s+[A-Z]$/, '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();
}

export function groupMaterialNames<T extends { name: string }>(
  materials: readonly T[]
): { name: string; variants: T[] }[] {
  const groups = new Map<string, { name: string; variants: T[] }>();
  for (const material of materials) {
    const name = materialDisplayName(material.name);
    const key = name.toLowerCase();
    const group = groups.get(key);
    if (group) group.variants.push(material);
    else groups.set(key, { name, variants: [material] });
  }
  return [...groups.values()];
}

export function pickMaterialVariant<T>(
  variants: readonly T[],
  random = Math.random
): T {
  if (!variants.length)
    throw new Error('This material group contains no available variants.');
  return variants[Math.floor(random() * variants.length)];
}

export function distinctMaterialNames<T extends { name: string }>(
  materials: readonly T[]
): T[] {
  const names = new Set<string>();
  return materials.flatMap((material) => {
    const name = materialDisplayName(material.name);
    const key = name.toLowerCase();
    if (names.has(key)) return [];
    names.add(key);
    return [{ ...material, name }];
  });
}
