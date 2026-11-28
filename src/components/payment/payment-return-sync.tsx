'use client';

import { useBillingPaymentSync } from '@/hooks/use-payment';
import { authClient } from '@/lib/auth-client';
import { PAYMENT_MAX_POLL_TIME, PAYMENT_POLL_INTERVAL } from '@/lib/constants';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

export function PaymentReturnSync() {
  const params = useSearchParams();
  const syncId =
    params.get('payment') === 'syncing' ? (params.get('syncId') ?? '') : '';
  const { data: session } = authClient.useSession();
  const [stoppedSyncId, setStoppedSyncId] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const t = useTranslations('Dashboard.settings.billing');
  const polling = Boolean(
    syncId && session?.user.id && stoppedSyncId !== syncId
  );
  const { data: synced, error } = useBillingPaymentSync(
    session?.user.id,
    syncId,
    {
      enabled: polling,
      refetchInterval: polling ? PAYMENT_POLL_INTERVAL : false,
    }
  );

  useEffect(() => {
    if (!polling) return;
    const timer = window.setTimeout(() => {
      setStoppedSyncId(syncId);
      toast.info(t('paymentSyncDelayed'));
    }, PAYMENT_MAX_POLL_TIME);
    return () => window.clearTimeout(timer);
  }, [polling, syncId, t]);

  useEffect(() => {
    if (!polling || !error) return;
    setStoppedSyncId(syncId);
    toast.error(error.message);
  }, [polling, syncId, error]);

  useEffect(() => {
    if (!polling || !synced) return;
    setStoppedSyncId(syncId);
    // 仅以服务端确认的回调记录为准，不信任付款页 URL 中的 status。
    void Promise.all([
      queryClient.invalidateQueries({ queryKey: ['credits'] }),
      queryClient.invalidateQueries({ queryKey: ['payment'] }),
    ])
      .then(() => {
        const url = new URL(window.location.href);
        if (url.searchParams.get('syncId') !== syncId) return;
        for (const key of [
          'payment',
          'syncId',
          'payment_id',
          'subscription_id',
          'status',
          'email',
          'license_key',
        ])
          url.searchParams.delete(key);
        window.history.replaceState(
          null,
          '',
          `${url.pathname}${url.search}${url.hash}`
        );
      })
      .catch((refreshError: unknown) => {
        toast.error(
          refreshError instanceof Error
            ? refreshError.message
            : t('paymentSyncDelayed')
        );
      });
  }, [polling, synced, syncId, queryClient, t]);

  return null;
}
