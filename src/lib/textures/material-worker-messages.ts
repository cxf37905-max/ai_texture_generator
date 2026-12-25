import type {
  MaterialSettings,
  TextureExportTarget,
  TextureResult,
  ModelShape,
} from './material-presets';
import type { ExternalMaterial } from './external-materials';
import type {
  MaterialMapPreview,
  TextureChannelDimensions,
} from './source-material-maps';

export interface OriginalPreviewMaps {
  decodedHeight?: Blob;
  maps: MaterialMapPreview[];
  pixels: Partial<TextureResult['pixels']>;
  colorAlpha: boolean;
  dimensions?: { width: number; height: number };
  pixelDimensions?: TextureChannelDimensions;
}

interface MaterialRequest {
  externalPreset?: ExternalMaterial;
  size: number;
  settings: MaterialSettings;
  assetRoot: string;
  previewShape?: ModelShape;
}

export type TextureWorkerRequest =
  | { type: 'thumbnails'; maps: MaterialMapPreview[]; size: number }
  | ({ type: 'preview' } & MaterialRequest)
  | ({
      type: 'export';
      target: TextureExportTarget;
    } & MaterialRequest)
  | ({
      type: 'map';
      channel: string;
      tiled: boolean;
    } & MaterialRequest);

export type TextureWorkerResult =
  | (Pick<TextureResult, 'size' | 'renderSettings' | 'maps'> & {
      thumbnailStrip?: Blob;
      originalPreview: OriginalPreviewMaps;
    })
  | Blob;

export type TextureWorkerResponse =
  | { id: number; percent: number | null }
  | { id: number; result: TextureWorkerResult }
  | { id: number; error: string };
