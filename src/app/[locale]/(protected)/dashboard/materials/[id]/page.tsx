import { notFound } from 'next/navigation';
import { z } from 'zod';
import { getSession } from '@/lib/server';
import {
  findAiTextureJob,
  publicAiTextureJob,
} from '@/lib/textures/ai-texture-jobs';
import { DashboardHeader } from '@/components/dashboard/dashboard-header';
import { AiMaterialDetail } from '@/components/texture-studio/ai-material-detail';

export default async function MaterialDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSession();
  if (!session || !z.uuid().safeParse(id).success) notFound();
  const job = await findAiTextureJob(id, session.user.id);
  if (!job) notFound();
  return (
    <>
      <DashboardHeader
        breadcrumbs={[
          { label: 'My Textures', href: '/dashboard' },
          { label: 'Texture preview', isCurrentPage: true },
        ]}
      />
      <AiMaterialDetail initial={publicAiTextureJob(job)} />
    </>
  );
}
