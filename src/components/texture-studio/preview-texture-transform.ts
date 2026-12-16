import type { MaterialSettings } from '@/lib/textures/material-presets';
import type { Matrix3 } from 'three';
import { materialTextureMapping } from '@/lib/textures/material-texture-mapping';

export type PreviewPattern = Pick<
  MaterialSettings,
  'repeats' | 'rotation' | 'seed'
> & { material?: MaterialSettings['material'] };

export function setPreviewTextureTransform(
  matrix: Matrix3,
  { material, repeats, rotation, seed }: PreviewPattern,
  width: number,
  tiled: boolean,
  height = width
) {
  const mapping = materialTextureMapping(
    { material, repeats, rotation, seed },
    width,
    height
  );
  const sin = [0, 1, 0, -1][rotation / 90];
  const cos = [1, 0, -1, 0][rotation / 90];
  const tileScale = tiled ? 3 : 1;
  matrix.set(
    cos * mapping.scale[0] * tileScale,
    -sin * mapping.scale[1] * tileScale,
    mapping.offset[0],
    sin * mapping.scale[0] * tileScale,
    cos * mapping.scale[1] * tileScale,
    mapping.offset[1],
    0,
    0,
    1
  );
}
