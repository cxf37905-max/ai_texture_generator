'use client';

import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import {
  useAdminUserOrders,
  useRefundUserOrder,
} from '@/hooks/use-admin-user-orders';
import { Loader2Icon } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';

interface UserOrderCellProps {
  userId: string;
  paymentId?: string;
  onSelectPayment: (paymentId: string) => void;
  column:
    | 'payment'
    | 'purchasedCredits'
    | 'consumedCredits'
    | 'refundableAmount'
    | 'refund';
}

export function UserOrderCell({
  userId,
  paymentId,
  onSelectPayment,
  column,
}: UserOrderCellProps) {
  const t = useTranslations('Dashboard.admin.users.billing');
  const orderT = useTranslations('Dashboard.admin.orders');
  const locale = useLocale();
  const query = useAdminUserOrders(userId);
  const refund = useRefundUserOrder();
  const orders = query.data?.pages.flatMap((page) => page.orders) ?? [];
  const order =
    orders.find((item) => item.paymentId === paymentId) ?? orders[0];
  const money = (amount: number, currency: string) => {
    const formatter = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
    });
    return formatter.format(
      amount / 10 ** (formatter.resolvedOptions().maximumFractionDigits ?? 2)
    );
  };

  if (query.isPending) return <Skeleton className="h-7 w-28" />;
  if (query.error)
    return (
      <div className="space-y-1">
        <span role="alert" className="text-xs text-destructive">
          {orderT('loadError')}
        </span>
        {column === 'payment' && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void query.refetch()}
          >
            {orderT('refresh')}
          </Button>
        )}
      </div>
    );
  if (!order)
    return (
      <span className="text-muted-foreground">
        {column === 'payment' ? t('noPayment') : '—'}
      </span>
    );

  if (
    column === 'purchasedCredits' ||
    column === 'consumedCredits' ||
    column === 'refundableAmount'
  ) {
    if (order.error) return <span className="text-muted-foreground">—</span>;
    return (
      <div
        className="tabular-nums"
        title={column === 'refundableAmount' ? orderT('formula') : undefined}
      >
        {column === 'refundableAmount'
          ? money(order.partialRefundAmount, order.currency)
          : column === 'purchasedCredits'
            ? order.purchasedCredits
            : order.consumedCredits}
      </div>
    );
  }

  if (column === 'payment') {
    const label = (item: typeof order) =>
      `${money(item.amount, item.currency)} · ${new Intl.DateTimeFormat(locale, { dateStyle: 'short' }).format(new Date(item.createdAt))}`;
    return (
      <div className="space-y-1.5">
        {orders.length > 1 || query.hasNextPage ? (
          <Select value={order.paymentId} onValueChange={onSelectPayment}>
            <SelectTrigger
              size="sm"
              aria-label={t('selectPayment')}
              className="w-full min-w-36 max-w-52"
            >
              <SelectValue>{label(order)}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {orders.map((item) => (
                <SelectItem key={item.paymentId} value={item.paymentId}>
                  {label(item)}
                </SelectItem>
              ))}
              {query.hasNextPage && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full"
                  disabled={query.isFetchingNextPage}
                  onClick={(event) => {
                    event.preventDefault();
                    void query.fetchNextPage();
                  }}
                >
                  {t('morePayments')}
                </Button>
              )}
            </SelectContent>
          </Select>
        ) : (
          <div className="tabular-nums">
            {money(order.amount, order.currency)}
            <span className="ml-2 text-xs text-muted-foreground">
              {new Intl.DateTimeFormat(locale, { dateStyle: 'short' }).format(
                new Date(order.createdAt)
              )}
            </span>
          </div>
        )}
        {order.refundStatus !== 'none' && (
          <div className="text-xs text-muted-foreground">
            {orderT(`refundStatus.${order.refundStatus}`)}
          </div>
        )}
        {order.error && (
          <p
            role="alert"
            className="max-w-52 whitespace-normal text-xs text-destructive"
          >
            {order.error}
          </p>
        )}
      </div>
    );
  }

  const disabled =
    Boolean(order.refundDisabledReason) || refund.isPending || query.isFetching;
  return (
    <div className="grid w-max grid-cols-1 gap-2">
      <Button
        variant="default"
        size="sm"
        className="w-full"
        disabled={disabled || order.fullRefundAmount <= 0}
        onClick={() => refund.mutate({ order, mode: 'full' })}
      >
        {refund.isPending && refund.variables.mode === 'full' && (
          <Loader2Icon className="animate-spin" />
        )}
        {orderT('fullRefund', {
          amount: money(order.fullRefundAmount, order.currency),
        })}
      </Button>
      <Button
        variant="default"
        size="sm"
        className="w-full"
        disabled={disabled || order.partialRefundAmount <= 0}
        title={orderT('formula')}
        onClick={() => refund.mutate({ order, mode: 'remaining' })}
      >
        {refund.isPending && refund.variables.mode === 'remaining' && (
          <Loader2Icon className="animate-spin" />
        )}
        {orderT('partialRefund', {
          amount: money(order.partialRefundAmount, order.currency),
        })}
      </Button>
    </div>
  );
}
