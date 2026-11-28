import { libraryMaterials } from '@/lib/textures/library-catalog';

export const dynamic = 'force-static';

export function GET() {
  return Response.json(
    { materials: libraryMaterials },
    { headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=3600' } }
  );
}
