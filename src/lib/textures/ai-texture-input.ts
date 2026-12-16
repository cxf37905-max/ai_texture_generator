import { z } from 'zod';
import {
  getAiTextureImageError,
  getAiTexturePromptError,
} from './ai-texture-input-rules';
import { materialCategories } from './material-categories';
import {
  aiTextureMethodSchema,
  aiTextureResolutionSchema,
} from './ai-texture-types';

export const aiTextureInputSchema = z.object({
  id: z.uuid(),
  method: aiTextureMethodSchema,
  resolution: aiTextureResolutionSchema.default(2048),
  category: z.enum(materialCategories.map((category) => category.id)),
  prompt: z
    .string()
    .trim()
    .superRefine((prompt, context) => {
      const message = getAiTexturePromptError(prompt);
      if (message) context.addIssue({ code: 'custom', message });
    }),
});

export async function validateAiTextureFile(
  file: File | undefined,
  method: string
) {
  if (method === 'description') {
    if (file) throw new Error('Text generation does not accept an image.');
    return;
  }
  const error = getAiTextureImageError(file);
  if (error) throw new Error(error);
  if (!file) throw new Error('Please upload an image.');
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const png =
    bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71;
  const jpeg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
  const webp =
    String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
    String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP';
  if (
    !(png && file.type === 'image/png') &&
    !(jpeg && file.type === 'image/jpeg') &&
    !(webp && file.type === 'image/webp')
  )
    throw new Error('Please upload a PNG, JPEG, or WebP image.');
}
