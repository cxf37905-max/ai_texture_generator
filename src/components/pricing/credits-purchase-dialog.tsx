'use client';

import { useOfferTracking } from '@/operations/track';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { usePricePlans } from '@/config/price-config';
import { yearlyDiscountPercent } from '@/config/website';
import { LocaleLink } from '@/i18n/navigation';
import { formatPrice } from '@/lib/formatter';
import { cn } from '@/lib/utils';
import {
  PaymentTypes,
  PlanIntervals,
  type PlanInterval,
} from '@/payment/types';
import { Routes } from '@/routes';
import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { CheckoutButton } from './create-checkout-button';

interface CreditsPurchaseDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  balance?: number;
  requiredCredits: number;
  beforeCheckout: () => Promise<void>;
  portalContainer?: HTMLElement | null;
}

export function CreditsPurchaseDialog({
  open,
  onOpenChange,
  userId,
  balance,
  requiredCredits,
  beforeCheckout,
  portalContainer,
}: CreditsPurchaseDialogProps) {
  useOfferTracking(open);
  const t = useTranslations('PricingPage');
  const copy = useTranslations('PricingPage.CreditsDialog');
  const card = useTranslations('PricingPage.PricingCard');
  const configuredPlans = usePricePlans();
  const [selection, setSelection] = useState<PlanInterval>(PlanIntervals.MONTH);
  const plans = Object.values(configuredPlans)
    .filter((plan) => !plan.isFree && !plan.disabled && plan.credits?.enable)
    .map((plan) => ({
      ...plan,
      prices: plan.prices.filter(
        (price) =>
          !price.disabled &&
          Boolean(price.priceId) &&
          price.type === PaymentTypes.SUBSCRIPTION
      ),
    }));
  const intervals = [PlanIntervals.MONTH, PlanIntervals.YEAR].filter(
    (interval) =>
      plans.some((plan) =>
        plan.prices.some((price) => price.interval === interval)
      )
  );
  const interval = intervals.includes(selection) ? selection : intervals[0];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        portalContainer={portalContainer}
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl p-5 sm:max-w-4xl sm:p-6"
      >
        <DialogHeader className="gap-2 pr-6">
          <DialogTitle className="text-2xl font-semibold tracking-tight">
            {copy('title')}
          </DialogTitle>
          <DialogDescription className="leading-relaxed">
            {balance === undefined
              ? copy('required', { required: requiredCredits })
              : copy('balance', { balance, required: requiredCredits })}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          {intervals.length > 1 && (
            <ToggleGroup
              type="single"
              value={interval}
              onValueChange={(value) =>
                value && setSelection(value as PlanInterval)
              }
              aria-label={copy('billingPeriod')}
              className="mx-auto rounded-lg border p-1"
            >
              {intervals.map((period) => (
                <ToggleGroupItem
                  key={period}
                  value={period}
                  className="rounded-md px-4 text-sm data-[state=on]:bg-primary data-[state=on]:text-primary-foreground"
                >
                  {t(period === PlanIntervals.YEAR ? 'yearly' : 'monthly')}
                  {period === PlanIntervals.YEAR &&
                    yearlyDiscountPercent > 0 && (
                      <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700 dark:bg-red-950/60 dark:text-red-300">
                        {t('yearlySavings', { percent: yearlyDiscountPercent })}
                      </span>
                    )}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          )}
          {interval && (
            <div className="grid text-center text-xs leading-relaxed text-muted-foreground">
              {[PlanIntervals.MONTH, PlanIntervals.YEAR].map((period) => (
                <p
                  key={period}
                  aria-hidden={period !== interval}
                  className={cn(
                    'col-start-1 row-start-1',
                    period !== interval && 'invisible'
                  )}
                >
                  {copy(
                    period === PlanIntervals.YEAR
                      ? 'annualCredits'
                      : 'monthlyCredits'
                  )}
                </p>
              ))}
            </div>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {plans.map((plan) => {
            const price = plan.prices.find(
              (price) => price.interval === interval
            );
            if (!price) return null;
            const amount = formatPrice(price.amount, price.currency);
            return (
              <section
                key={plan.id}
                data-plan={plan.id}
                className={cn(
                  'credits-purchase-plan relative flex flex-col rounded-xl border p-4',
                  plan.popular && 'border-primary bg-primary/5'
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-semibold">{plan.name}</h3>
                  {plan.popular && (
                    <span className="text-xs font-medium text-primary">
                      {card('popular')}
                    </span>
                  )}
                </div>
                <p className="mt-3 flex flex-wrap items-baseline gap-1">
                  <span className="text-3xl font-semibold tracking-tight">
                    {amount}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {card(
                      interval === PlanIntervals.YEAR ? 'perYear' : 'perMonth'
                    )}
                  </span>
                </p>
                <p className="mt-3 font-medium">
                  {card('monthlyCredits', { credits: plan.credits!.amount })}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  {plan.credits!.expireDays
                    ? card('creditValidityAndRollover', {
                        days: plan.credits!.expireDays,
                      })
                    : card('creditsDoNotExpire')}
                </p>
                <ul className="my-4 space-y-2 text-xs leading-relaxed text-muted-foreground">
                  {plan.features?.slice(0, 3).map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <Check
                        className="mt-0.5 size-3.5 shrink-0 text-primary"
                        aria-hidden="true"
                      />
                      {feature}
                    </li>
                  ))}
                </ul>
                <CheckoutButton
                  userId={userId}
                  planId={plan.id}
                  priceId={price.priceId}
                  beforeCheckout={beforeCheckout}
                  className="mt-auto w-full"
                >
                  {copy('choosePlan', { plan: plan.name ?? plan.id })}
                </CheckoutButton>
                <p className="mt-3 min-h-12 text-xs leading-relaxed text-muted-foreground">
                  {card(
                    price.trialPeriodDays
                      ? 'subscriptionAfterTrial'
                      : 'subscriptionRenewal',
                    {
                      price: amount,
                      period: card(
                        interval === PlanIntervals.YEAR ? 'year' : 'month'
                      ),
                    }
                  )}
                </p>
              </section>
            );
          })}
        </div>
        {intervals.length === 0 && <output>{copy('unavailable')}</output>}
        <div className="flex flex-col items-center justify-between gap-3 border-t pt-4 sm:flex-row">
          <p className="text-xs text-muted-foreground">
            {card('cancelInBilling')}{' '}
            <LocaleLink
              href={Routes.SettingsBilling}
              className="text-primary underline underline-offset-2"
            >
              {card('billingSettings')}
            </LocaleLink>
            .
          </p>
          <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
            {copy('back')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
