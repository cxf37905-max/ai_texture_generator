import type { ExternalMaterial } from './external-materials';
import type { AiTextureJob } from './ai-texture-types';
import { aiTextureChannels, isAiTextureFileKey } from './ai-texture-types';
import type { MaterialCategory } from './material-categories';

const families: Record<MaterialCategory, string> = {
  metal: 'Metal',
  fabric: 'Fabric & Woven',
  wood: 'Wood',
  leather: 'Leather',
  building: 'Brick & Block',
  stone: 'Stone & Rock',
  terrain: 'Natural Ground',
  plastic: 'Plastic, Rubber & Composites',
  paper: 'Paper & Packaging',
  glass: 'Glass, Ice & Water',
  organic: 'Organic',
  other: 'Other Materials',
};

export function aiTexturePreset(
  job: AiTextureJob,
  category: MaterialCategory
): ExternalMaterial {
  const id = `ai_${job.id.replaceAll('-', '')}`;
  const files = (job.mapKeys ?? aiTextureChannels)
    .filter(isAiTextureFileKey)
    .map((channel) => ({
      name: channel.startsWith('extra_')
        ? `Material_${channel}_Ref.png`
        : `Material_${channel === 'color' ? 'BaseColor' : channel}.png`,
      url: `/api/texture-generation/${job.id}/maps/${channel}`,
    }));
  return {
    id: `external:${id}`,
    asset: `external-${id}`,
    name: 'Generated material',
    displayName: 'Your material',
    family: families[category],
    category,
    color: '#ffffff',
    roughness: 0.6,
    metallic: category === 'metal',
    keywords: '',
    sourceManifest: { kind: 'images', channels: {}, files },
  };
}
