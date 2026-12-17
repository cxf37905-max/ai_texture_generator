'use server';
import { getSession } from '@/lib/server';
import { notFound, redirect } from 'next/navigation';
import { reconcile } from './billing';
export async function syncBills() {
  const session = await getSession();
  if (session?.user.role !== 'admin') notFound();
  const ok = await reconcile();
  redirect(
    '/admin/analytics?tab=' +
      encodeURIComponent('收入') +
      '&sync=' +
      (ok ? 'ok' : 'error')
  );
}
