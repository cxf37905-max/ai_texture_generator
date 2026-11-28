export function drawTexturePixels(pixels: Uint8ClampedArray, size: number) {
  const canvas = new OffscreenCanvas(size, size);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot draw texture maps.');
  context.putImageData(
    new ImageData(new Uint8ClampedArray(pixels), size, size),
    0,
    0
  );
  return canvas;
}

export async function renderTextureMap(
  pixels: Uint8ClampedArray | Blob | undefined,
  size: number,
  tiled: boolean
) {
  if (!pixels) throw new Error('This texture map has no preview image.');
  if (pixels instanceof Blob && !tiled) return pixels;
  let source: OffscreenCanvas;
  if (pixels instanceof Blob) {
    const image = await createImageBitmap(pixels);
    source = new OffscreenCanvas(image.width, image.height);
    const context = source.getContext('2d');
    if (!context) {
      image.close();
      throw new Error('This browser cannot draw texture maps.');
    }
    context.drawImage(image, 0, 0);
    image.close();
  } else source = drawTexturePixels(pixels, size);
  if (!tiled) return source.convertToBlob();

  const canvas = new OffscreenCanvas(source.width, source.height);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot draw tiled texture maps.');
  // 一次铺满画布，避免分开绘制时在非整数像素处留下细线。
  const pattern = context.createPattern(source, 'repeat');
  if (!pattern) throw new Error('This browser cannot repeat texture maps.');
  pattern.setTransform(new DOMMatrix().scale(1 / 3));
  context.fillStyle = pattern;
  context.fillRect(0, 0, canvas.width, canvas.height);
  return canvas.convertToBlob();
}
