'use client';
import { useEffect } from 'react';
import { authClient } from '@/lib/auth-client';
import { track } from './track';
export function VisitTracker() {
  const { data, isPending } = authClient.useSession();
  useEffect(() => {
    if (!isPending) track('visit', data?.user.id);
  }, [isPending, data?.user.id]);
  return null;
}
