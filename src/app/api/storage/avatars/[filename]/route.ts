import { requireSession, unauthorizedResponse } from '@/lib/require-session';
import { readFile } from '@/storage';

const imageTypes: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
};

export async function GET(
  request: Request,
  { params }: { params: Promise<{ filename: string }> }
) {
  if (!(await requireSession(request))) return unauthorizedResponse();
  const { filename } = await params;
  const match =
    /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.(png|jpe?g|webp)$/i.exec(
      filename
    );
  if (!match) return new Response('Not found', { status: 404 });
  const image = await readFile(`avatars/${filename}`);
  if (!image) return new Response('Not found', { status: 404 });
  return new Response(image, {
    headers: {
      'Content-Type': imageTypes[match[2].toLowerCase()],
      'Cache-Control': 'private, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
