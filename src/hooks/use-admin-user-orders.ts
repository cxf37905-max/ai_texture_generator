'use client';

import { getAdminOrdersAction } from '@/actions/get-admin-orders';
import { refundAdminOrderAction } from '@/actions/refund-admin-order';
import type { AdminOrder, AdminRefundMode } from '@/payment/admin/order-types';
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

export function useAdminUserOrders(userId: string) {
  const t = useTranslations('Dashboard.admin.orders');
  const queryClient = useQueryClient();
  return useInfiniteQuery({
    queryKey: ['admin-user-orders', userId],
    initialPageParam: 0,
    queryFn: async ({ pageParam }) => {
      const result = await getAdminOrdersAction({
        userId,
        pageIndex: pageParam,
      });
      if (!result?.data?.success || !('ordersPage' in result.data)) {
        throw new Error(result?.serverError?.error ?? t('loadError'));
      }
      // 回调完成后，订单轮询同时刷新用户余额和订阅状态。
      const previous = queryClient.getQueryData<{
        pages: Array<{ orders: AdminOrder[] }>;
      }>(['admin-user-orders', userId]);
      if (
        previous?.pages.some((page) =>
          page.orders.some((order) => order.refundStatus === 'processing')
        ) &&
        !result.data.ordersPage.orders.some(
          (order) => order.refundStatus === 'processing'
        )
      ) {
        void queryClient.invalidateQueries({ queryKey: ['users'] });
        void queryClient.invalidateQueries({ queryKey: ['credits'] });
        void queryClient.invalidateQueries({ queryKey: ['payment'] });
      }
      return result.data.ordersPage;
    },
    getNextPageParam: (page) => (page.hasMore ? page.pageIndex + 1 : undefined),
    staleTime: 30_000,
    retry: false,
    refetchInterval: (query) =>
      query.state.data?.pages.some((page) =>
        page.orders.some((order) => order.refundStatus === 'processing')
      )
        ? 5000
        : false,
  });
}

export function useRefundUserOrder() {
  const t = useTranslations('Dashboard.admin.orders');
  const queryClient = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: async ({
      order,
      mode,
    }: {
      order: AdminOrder;
      mode: AdminRefundMode;
    }) => {
      const result = await refundAdminOrderAction({
        paymentId: order.paymentId,
        mode,
        expectedAmount:
          mode === 'full' ? order.fullRefundAmount : order.partialRefundAmount,
        expectedRemainingCredits: order.remainingCredits,
      });
      if (!result?.data?.success || !('refund' in result.data))
        throw new Error(result?.serverError?.error ?? t('refundError'));
      if (result.data.refund.status === 'changed')
        throw new Error(t('changed'));
      if (result.data.refund.status === 'failed')
        throw new Error(t('refundError'));
      return result.data.refund;
    },
    onSuccess: () => toast.success(t('submitted')),
    onError: (error) => toast.error(error.message),
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['admin-user-orders'] }),
        queryClient.invalidateQueries({ queryKey: ['users'] }),
        queryClient.invalidateQueries({ queryKey: ['credits'] }),
        queryClient.invalidateQueries({ queryKey: ['payment'] }),
      ]);
    },
  });
}
