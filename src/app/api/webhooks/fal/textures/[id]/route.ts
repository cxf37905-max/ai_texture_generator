import { after } from 'next/server';
import { z } from 'zod';
import { validFalTextureCallbackToken } from '@/lib/textures/fal-texture-webhook-url';
import { verifyFalTextureWebhook } from '@/lib/textures/verify-fal-texture-webhook';
import { receiveFalTextureCallback } from '@/lib/textures/ai-texture-jobs';
import { pollAiTextureJob } from '@/lib/textures/poll-ai-texture-jobs';

export const maxDuration = 300;
const callbackSchema = z.object({
  request_id: z.string().min(1),
  status: z.enum(['OK', 'ERROR']),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (
    !z.uuid().safeParse(id).success ||
    !validFalTextureCallbackToken(
      id,
      new URL(request.url).searchParams.get('token')
    )
  )
    return Response.json({ error: 'Invalid callback.' }, { status: 401 });
  const body = await request.text();
  if (Buffer.byteLength(body) > 256 * 1024)
    return Response.json({ error: 'Callback too large.' }, { status: 413 });
  if (!(await verifyFalTextureWebhook(request.headers, body)))
    return Response.json({ error: 'Invalid signature.' }, { status: 401 });
  const parsed = callbackSchema.safeParse(JSON.parse(body));
  if (!parsed.success)
    return Response.json({ error: 'Invalid result.' }, { status: 400 });
  const job = await receiveFalTextureCallback(
    id,
    parsed.data.request_id,
    parsed.data.status === 'ERROR'
  );
  if (!job) return Response.json({ error: 'Task not found.' }, { status: 404 });
  if (['queued', 'saving'].includes(job.status))
    after(() => pollAiTextureJob(id));
  return Response.json({ received: true });
}
