import { NextResponse } from 'next/server';
import { requireSession, unauthorizedResponse } from '@/lib/require-session';
import {
  aiTextureInputSchema,
  validateAiTextureFile,
} from '@/lib/textures/ai-texture-input';
import {
  createAiTextureJob,
  publicAiTextureJob,
} from '@/lib/textures/ai-texture-jobs';
import { aiTexturePrices } from '@/lib/textures/ai-texture-config';
import { retryTexturePreparation } from '@/lib/textures/retry-texture-preparation';
import { DuplicateAiTextureError } from '@/lib/textures/duplicate-ai-texture-error';
import { TextureSafetyError } from '@/lib/textures/texture-safety';
import {
  AI_TEXTURE_FILE_SIZE_ERROR,
  AI_TEXTURE_MAX_UPLOAD_SIZE,
} from '@/lib/textures/ai-texture-input-rules';

export const maxDuration = 120;

export function GET() {
  return NextResponse.json(
    { costs: aiTexturePrices() },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(request: Request) {
  const session = await retryTexturePreparation(() => requireSession(request));
  if (!session) return unauthorizedResponse();
  if (request.headers.get('origin') !== new URL(request.url).origin)
    return NextResponse.json(
      { error: 'Invalid request origin.' },
      { status: 403 }
    );
  if (
    Number(request.headers.get('content-length')) >
    AI_TEXTURE_MAX_UPLOAD_SIZE + 20000
  )
    return NextResponse.json(
      { error: AI_TEXTURE_FILE_SIZE_ERROR },
      { status: 413 }
    );
  const form = await request.formData();
  const parsed = aiTextureInputSchema.safeParse({
    id: form.get('id'),
    method: form.get('method'),
    resolution: form.has('resolution')
      ? Number(form.get('resolution'))
      : undefined,
    category: form.get('category'),
    prompt: form.get('prompt') ?? '',
  });
  if (!parsed.success)
    return NextResponse.json(
      { error: parsed.error.issues[0].message },
      { status: 400 }
    );
  const uploaded = form.get('image');
  const file = uploaded instanceof File ? uploaded : undefined;
  try {
    await validateAiTextureFile(file, parsed.data.method);
  } catch (error) {
    return NextResponse.json(
      { error: (error as Error).message },
      { status: 400 }
    );
  }
  try {
    const job = await createAiTextureJob(
      session.user.id,
      parsed.data,
      file,
      form.get('allowDuplicate') === 'true'
    );
    return NextResponse.json(publicAiTextureJob(job), { status: 202 });
  } catch (error) {
    if (error instanceof TextureSafetyError)
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    if (error instanceof DuplicateAiTextureError)
      return NextResponse.json(
        { code: 'DUPLICATE_GENERATION', error: error.message },
        { status: 409 }
      );
    if (
      error instanceof Error &&
      error.message.startsWith('Insufficient credits')
    )
      return NextResponse.json(
        { error: 'You do not have enough credits.' },
        { status: 402 }
      );
    console.error('创建材质生成任务失败', {
      type: error instanceof Error ? error.name : 'unknown',
    });
    return NextResponse.json(
      {
        error:
          'Unable to start generation. Check your credits or try again later.',
      },
      { status: 503 }
    );
  }
}
