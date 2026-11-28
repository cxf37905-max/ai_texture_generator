import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireSession, unauthorizedResponse } from '@/lib/require-session';
import { findAiTextureJob } from '@/lib/textures/ai-texture-jobs';
import { aiTextureChannels } from '@/lib/textures/ai-texture-types';
import { readStoredAiTexture } from '@/lib/textures/ai-texture-storage';

export const maxDuration = 60;

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string; channel: string }> }
) {
  const session = await requireSession(request);
  if (!session) return unauthorizedResponse();
  const { id, channel } = await context.params;
  const parsedChannel = z.enum(aiTextureChannels).safeParse(channel);
  if (!z.uuid().safeParse(id).success || !parsedChannel.success)
    return NextResponse.json(
      { error: 'Invalid texture map.' },
      { status: 400 }
    );
  const job = await findAiTextureJob(id, session.user.id);
  const key =
    job?.status === 'completed'
      ? job.storedMaps?.[parsedChannel.data]
      : undefined;
  if (!key)
    return NextResponse.json(
      { error: 'Texture map not found.' },
      { status: 404 }
    );
  const response = await readStoredAiTexture(key);
  if (!response?.ok)
    return NextResponse.json(
      { error: 'Unable to load this texture map.' },
      { status: 502 }
    );
  return new Response(response.body, {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Disposition': `inline; filename="${channel}.png"`,
    },
  });
}
