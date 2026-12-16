import { expect, it } from 'vitest';
import {
  aiTextureInputSchema,
  validateAiTextureFile,
} from '@/lib/textures/ai-texture-input';
import {
  AI_TEXTURE_MAX_UPLOAD_SIZE,
  AI_TEXTURE_MAX_PROMPT_LENGTH,
  getAiTextureImageError,
  getAiTexturePromptError,
} from '@/lib/textures/ai-texture-input-rules';

const input = {
  id: '0b193cf2-d709-4302-ae91-b4c4c09f27ef',
  method: 'description',
  category: 'wood',
  prompt: 'Wood planks',
};

it('仅接受1K和2K，未选择时沿用2K', () => {
  expect(aiTextureInputSchema.parse(input).resolution).toBe(2048);
  expect(
    aiTextureInputSchema.parse({ ...input, resolution: 1024 }).resolution
  ).toBe(1024);
  expect(
    aiTextureInputSchema.safeParse({ ...input, resolution: 4096 }).success
  ).toBe(false);
});

it('三种 AI 入口都需要文字，平面图的额外要求会随图片一起提交', () => {
  expect(
    aiTextureInputSchema.safeParse({ ...input, prompt: ' ' }).success
  ).toBe(false);
  expect(
    aiTextureInputSchema.safeParse({ ...input, method: 'image', prompt: '' })
      .success
  ).toBe(false);
  expect(
    aiTextureInputSchema.safeParse({ ...input, method: 'photo', prompt: '' })
      .success
  ).toBe(false);
  expect(
    aiTextureInputSchema.parse({
      ...input,
      method: 'image',
      prompt: '  Dark brown old wooden planks with added scratches and wear.  ',
    }).prompt
  ).toBe('Dark brown old wooden planks with added scratches and wear.');
});

it('拒绝伪造的分类、外部任务标识和客户端指定的接口', () => {
  expect(
    aiTextureInputSchema.safeParse({ ...input, category: 'admin' }).success
  ).toBe(false);
  expect(
    aiTextureInputSchema.safeParse({ ...input, id: '../another-user' }).success
  ).toBe(false);
  expect(
    aiTextureInputSchema.safeParse({
      ...input,
      method: 'fal-ai/expensive-model',
    }).success
  ).toBe(false);
});

it('上传入口检查真实文件头、类型和模板的文件大小限制', async () => {
  await expect(validateAiTextureFile(undefined, 'photo')).rejects.toThrow(
    'upload'
  );
  await expect(
    validateAiTextureFile(
      new File(['<svg/>'], 'fake.png', { type: 'image/png' }),
      'image'
    )
  ).rejects.toThrow('PNG');
  const tooLarge = new File(
    [new Uint8Array(4 * 1024 * 1024 + 1)],
    'large.png',
    { type: 'image/png' }
  );
  await expect(validateAiTextureFile(tooLarge, 'image')).rejects.toThrow(
    'optimized'
  );
  await expect(
    validateAiTextureFile(new File(['image'], 'x.png'), 'description')
  ).rejects.toThrow('does not accept');
});

it.each([
  'description',
  'image',
  'photo',
])('%s 的前后端都拒绝空白文字和超过网站上限的提示词', (method) => {
  const atLimit = 'a'.repeat(AI_TEXTURE_MAX_PROMPT_LENGTH);
  const overLimit = `${atLimit}b`;
  expect(getAiTexturePromptError(' \n ')).toContain('description');
  expect(getAiTexturePromptError(atLimit)).toBeUndefined();
  expect(getAiTexturePromptError(overLimit)).toContain('2000');
  expect(
    aiTextureInputSchema.safeParse({ ...input, method, prompt: atLimit })
      .success
  ).toBe(true);
  const rejected = aiTextureInputSchema.safeParse({
    ...input,
    method,
    prompt: overLimit,
  });
  expect(rejected.success).toBe(false);
  if (!rejected.success)
    expect(rejected.error.issues[0].message).toBe(
      getAiTexturePromptError(overLimit)
    );
});

it.each([
  'image',
  'photo',
])('%s 校验处理后的上传体积，原始大图交给浏览器处理', async (method) => {
  const bytes = new Uint8Array(AI_TEXTURE_MAX_UPLOAD_SIZE);
  bytes.set([137, 80, 78, 71]);
  const atLimit = new File([bytes], 'limit.png', { type: 'image/png' });
  const overLimit = new File([bytes, 'x'], 'large.png', {
    type: 'image/png',
  });
  expect(getAiTextureImageError(atLimit)).toBeUndefined();
  await expect(validateAiTextureFile(atLimit, method)).resolves.toBeUndefined();
  expect(getAiTextureImageError(overLimit)).toContain('optimized');
  await expect(validateAiTextureFile(overLimit, method)).rejects.toThrow(
    getAiTextureImageError(overLimit)
  );
});

it.each([
  { type: 'image/png', bytes: [137, 80, 78, 71] },
  { type: 'image/jpeg', bytes: [255, 216, 255] },
  {
    type: 'image/webp',
    bytes: [...new TextEncoder().encode('RIFF0000WEBP')],
  },
])('两个图片入口都接受现有的 $type 格式', async ({ type, bytes }) => {
  const file = new File([new Uint8Array(bytes)], 'texture', { type });
  expect(getAiTextureImageError(file)).toBeUndefined();
  for (const method of ['image', 'photo'])
    await expect(validateAiTextureFile(file, method)).resolves.toBeUndefined();
});

it('前端拒绝不支持的格式，服务端还会拒绝伪造的图片类型', async () => {
  const svg = new File(['<svg/>'], 'texture.svg', { type: 'image/svg+xml' });
  expect(getAiTextureImageError(svg)).toContain('PNG');
  await expect(validateAiTextureFile(svg, 'photo')).rejects.toThrow('PNG');
  const mislabeled = new File(
    [new Uint8Array([255, 216, 255])],
    'texture.png',
    {
      type: 'image/png',
    }
  );
  await expect(validateAiTextureFile(mislabeled, 'photo')).rejects.toThrow(
    'PNG'
  );
});
