import { textureChannels, type TextureSurfacePixels } from './material-presets';
import type { MaterialMapPreview, TextureChannelDimensions } from './source-material-maps';

const thumbnailSize = 96;

export async function renderTextureThumbnailStrip(
  pixels: Partial<TextureSurfacePixels>,
  size: number,
  maps?: MaterialMapPreview[],
  height = size,
  dimensions?: TextureChannelDimensions
) {
  const choices =
    maps ??
    textureChannels.map((channel) => ({
      id: channel,
      channel,
      image: undefined,
    }));
  const canvas = new OffscreenCanvas(
    thumbnailSize * choices.length,
    thumbnailSize
  );
  const context = canvas.getContext('2d');
  if (!context)
    throw new Error('This browser cannot create texture thumbnails.');

  for (const [index, map] of choices.entries()) {
    const values = map.channel ? pixels[map.channel] : undefined;
    const imageSize = map.channel ? dimensions?.[map.channel] : undefined;
    const source = values
      ? new ImageData(new Uint8ClampedArray(values), imageSize?.width ?? size, imageSize?.height ?? height)
      : map.image;
    if (!source) throw new Error(`Texture map ${map.id} has no image.`);
    const thumbnail = await createImageBitmap(source);
    const scale = thumbnailSize / Math.max(thumbnail.width, thumbnail.height);
    const width = thumbnail.width * scale;
    const displayHeight = thumbnail.height * scale;
    context.drawImage(
      thumbnail,
      index * thumbnailSize + (thumbnailSize - width) / 2,
      (thumbnailSize - displayHeight) / 2,
      width,
      displayHeight
    );
    thumbnail.close();
  }

  return canvas.convertToBlob();
}
