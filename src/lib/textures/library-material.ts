import type { ExternalMaterial } from './external-materials';
import type { MaterialArtDirection } from './material-art-direction';
import type { MaterialCategory } from './material-categories';

export interface LibraryMaterial extends ExternalMaterial {
  direction: MaterialArtDirection;
  category: MaterialCategory;
}
