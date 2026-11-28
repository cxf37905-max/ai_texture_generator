import {
  AI_TEXTURE_MAX_UPLOAD_SIZE,
  getAiTextureImageTypeError,
} from './ai-texture-input-rules';

export async function prepareAiTextureImage(file: File): Promise<File> {
  const error = getAiTextureImageTypeError(file);
  if (error) throw new Error(error);
  if (file.size <= AI_TEXTURE_MAX_UPLOAD_SIZE) return file;

  const bitmap = await createImageBitmap(file);
  try {
    // 保持整张图的比例，不裁切；只在大图需要处理时调整尺寸与编码。
    let ratio = Math.min(1, 4096 / Math.max(bitmap.width, bitmap.height));
    for (let attempt = 0; attempt < 6; attempt++) {
      const canvas = new OffscreenCanvas(
        Math.max(1, Math.round(bitmap.width * ratio)),
        Math.max(1, Math.round(bitmap.height * ratio))
      );
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Unable to prepare this image.');
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      for (const quality of [1, 0.92, 0.84]) {
        const encoded = await canvas.convertToBlob({
          type: 'image/webp',
          quality,
        });
        if (encoded.size <= AI_TEXTURE_MAX_UPLOAD_SIZE) {
          const extension = encoded.type === 'image/webp' ? 'webp' : 'png';
          return new File(
            [encoded],
            `${file.name.replace(/\.[^.]+$/, '')}.${extension}`,
            { type: encoded.type }
          );
        }
      }
      ratio *= 0.75;
    }
    throw new Error('Unable to prepare this image. Please try another image.');
  } finally {
    bitmap.close();
  }
}
