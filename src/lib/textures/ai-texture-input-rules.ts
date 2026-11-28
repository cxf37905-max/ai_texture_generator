// 这是处理后的上传体积，不限制用户选择的原图；大图先在浏览器里处理。
export const AI_TEXTURE_MAX_UPLOAD_SIZE = 4 * 1024 * 1024;
export const AI_TEXTURE_MAX_PROMPT_LENGTH = 2000;
export const AI_TEXTURE_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const AI_TEXTURE_UPLOAD_HINT = 'PNG, JPEG or WebP';
export const AI_TEXTURE_FILE_SIZE_ERROR =
  'This image needs to be optimized before uploading. Please select it again.';

export function getAiTexturePromptError(prompt: string) {
  const trimmed = prompt.trim();
  if (!trimmed) return 'Please enter a texture description.';
  if (trimmed.length > AI_TEXTURE_MAX_PROMPT_LENGTH)
    return `Please keep your prompt within ${AI_TEXTURE_MAX_PROMPT_LENGTH} characters.`;
}

export function getAiTextureImageTypeError(file: File | undefined) {
  if (!file?.size) return 'Please upload an image.';
  if (!AI_TEXTURE_IMAGE_TYPES.includes(file.type))
    return 'Please upload a PNG, JPEG, or WebP image.';
}

export function getAiTextureImageError(file: File | undefined) {
  return (
    getAiTextureImageTypeError(file) ??
    (file && file.size > AI_TEXTURE_MAX_UPLOAD_SIZE
      ? AI_TEXTURE_FILE_SIZE_ERROR
      : undefined)
  );
}
