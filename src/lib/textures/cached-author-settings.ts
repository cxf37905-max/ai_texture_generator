import records from './catalog/author-settings.json';
import type { AuthorMaterialSettings } from './author-material-settings';

export function cachedAuthorSettings(asset: string): AuthorMaterialSettings | undefined {
  return (records as Record<string, { settings: AuthorMaterialSettings }>)[
    asset
  ]?.settings;
}
