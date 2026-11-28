import { notFound } from 'next/navigation';
import { getSession } from '@/lib/server';
import { listAiTextureHistory } from '@/lib/textures/ai-texture-history';
import { DashboardHeader } from '@/components/dashboard/dashboard-header';
import { AiMaterialHistory } from '@/components/texture-studio/ai-material-history';

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const session = await getSession();
  if (!session) notFound();
  const query = await searchParams;
  const page = Number(query.page ?? 1);
  if (!Number.isInteger(page) || page < 1 || page > 10000) notFound();
  const history = await listAiTextureHistory(session.user.id, page);
  return (
    <>
      <DashboardHeader
        breadcrumbs={[{ label: 'My Textures', isCurrentPage: true }]}
      />
      <AiMaterialHistory key={page} initial={history} page={page} />
    </>
  );
}
