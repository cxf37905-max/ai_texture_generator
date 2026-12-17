import { getDb } from '@/db';
import { operatingEvent } from '@/db/operations.schema';
import { getSession } from '@/lib/server';
import { beijingDay, channel } from '@/operations/calendar';
import { z } from 'zod';
const signal = z
  .object({
    visitor: z.string().uuid(),
    kind: z.enum(['visit', 'free', 'offer', 'checkout']),
    host: z.string().max(255),
    source: z.string().nullable(),
    entry: z.string(),
  })
  .strict();
const clean = (s: string) =>
  /^[a-z0-9_.-]{1,64}$/i.test(s) ? s.toLowerCase() : '';
export async function POST(request: Request) {
  const h = request.headers;
  if (
    h.get('origin') !== new URL(request.url).origin ||
    h.get('content-type') !== 'application/json' ||
    Number(h.get('content-length') ?? 9999) > 1024
  )
    return new Response(null, { status: 403 });
  const agent = h.get('user-agent') ?? '';
  if (/bot|crawler|spider|headless/i.test(agent))
    return new Response(null, { status: 204 });
  const parsed = signal.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  const { visitor, kind, host, source, entry } = parsed.data;
  const session = await getSession();
  if (session?.user.role === 'admin')
    return new Response(null, { status: 204 });
  const actor = session?.user.id ?? null;
  if ((kind === 'offer' || kind === 'checkout') && !actor)
    return new Response(null, { status: 401 });
  const region = h.get('x-vercel-ip-country') ?? '';
  const country = /^[A-Z]{2}$/.test(region) ? region : '未知';
  const device = /ipad|tablet/i.test(agent)
    ? '平板'
    : /mobi|android/i.test(agent)
      ? '手机'
      : '电脑';
  const os =
    ['Android', 'iPhone', 'iPad', 'Windows', 'Mac', 'Linux'].find((k) =>
      agent.includes(k)
    ) ?? '其他';
  const label = clean(source ?? '') || channel(clean(host));
  const id =
    kind === 'visit'
      ? `visit:${beijingDay()}:${visitor}:${actor ?? ''}`
      : crypto.randomUUID();
  const db = await getDb();
  await db
    .insert(operatingEvent)
    .values({
      id,
      visitor,
      actor,
      kind,
      label,
      detail: { country, device, os, entry: clean(entry) || '其他' },
    })
    .onConflictDoNothing();
  return new Response(null, { status: 204 });
}
