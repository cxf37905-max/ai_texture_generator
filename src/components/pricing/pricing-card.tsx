'use client';

import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { useCurrentUser } from '@/hooks/use-current-user';
import { useMounted } from '@/hooks/use-mounted';
import { LocaleLink, useLocalePathname } from '@/i18n/navigation';
import { formatPrice } from '@/lib/formatter';
import { cn } from '@/lib/utils';
import { Routes } from '@/routes';
import {
  type PaymentType,
  PaymentTypes,
  type PlanInterval,
  PlanIntervals,
  type Price,
  type PricePlan,
} from '@/payment/types';
import { CheckCircleIcon, XCircleIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { LoginWrapper } from '../auth/login-wrapper';
import { Badge } from '../ui/badge';
import { CheckoutButton } from './create-checkout-button';

interface PricingCardProps {
  plan: PricePlan;
  interval?: PlanInterval; // 'month' or 'year'
  paymentType?: PaymentType; // 'subscription' or 'one_time'
  metadata?: Record<string, string>;
  className?: string;
  isCurrentPlan?: boolean;
}

/**
 * Get the appropriate price object for the selected interval and payment type
 * @param plan The price plan
 * @param interval The selected interval (month or year)
 * @param paymentType The payment type (SUBSCRIPTION or one_time)
 * @returns The price object or undefined if not found
 */
function getPriceForPlan(
  plan: PricePlan,
  interval?: PlanInterval,
  paymentType?: PaymentType
): Price | undefined {
  if (plan.isFree) {
    // Free plan has no price
    return undefined;
  }

  // non-free plans must have a price
  return plan.prices.find((price) => {
    if (price.disabled) return false;
    if (paymentType === PaymentTypes.ONE_TIME) {
      return price.type === PaymentTypes.ONE_TIME;
    }
    return (
      price.type === PaymentTypes.SUBSCRIPTION && price.interval === interval
    );
  });
}

/**
 * Pricing Card Component
 *
 * Displays a single pricing plan with features and action button
 */
export function PricingCard({
  plan,
  interval,
  paymentType,
  metadata,
  className,
  isCurrentPlan = false,
}: PricingCardProps) {
  const t = useTranslations('PricingPage.PricingCard');
  const price = getPriceForPlan(plan, interval, paymentType);
  const currentUser = useCurrentUser();
  const currentPath = useLocalePathname();
  const mounted = useMounted();
  // console.log('pricing card, currentPath', currentPath);

  // generate formatted price and price label
  let formattedPrice = '';
  let priceLabel = '';
  if (plan.isFree) {
    formattedPrice = t('freePrice');
  } else if (price && price.amount > 0) {
    // price is available
    formattedPrice = formatPrice(price.amount, price.currency);
    if (interval === PlanIntervals.MONTH) {
      priceLabel = t('perMonth');
    } else if (interval === PlanIntervals.YEAR) {
      priceLabel = t('perYear');
    }
  } else {
    formattedPrice = t('notAvailable');
  }

  // check if plan is not free and has a price
  const canCheckout = !plan.isFree && Boolean(price?.priceId);
  // check if plan has a trial period, period is greater than 0
  const hasTrialPeriod = price?.trialPeriodDays && price.trialPeriodDays > 0;
  const monthlyPrice = plan.prices.find(
    (item) =>
      !item.disabled &&
      item.type === PaymentTypes.SUBSCRIPTION &&
      item.interval === PlanIntervals.MONTH &&
      item.currency === price?.currency
  );
  const originalYearlyAmount =
    price?.interval === PlanIntervals.YEAR &&
    monthlyPrice &&
    monthlyPrice.amount * 12 > price.amount
      ? monthlyPrice.amount * 12
      : undefined;
  const monthlyCredits =
    price?.type === PaymentTypes.SUBSCRIPTION && plan.credits?.enable
      ? plan.credits.amount
      : 0;

  return (
    <Card
      data-plan={plan.id}
      className={cn(
        'flex flex-col h-full overflow-visible',
        plan.popular && 'relative',
        isCurrentPlan && 'border-primary shadow-lg shadow-primary/10',
        className
      )}
    >
      {/* show popular badge if plan is recommended */}
      {plan.popular && (
        <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 z-10">
          <Badge
            variant="default"
            className="bg-primary text-primary-foreground"
          >
            {t('popular')}
          </Badge>
        </div>
      )}

      {/* show current plan badge if plan is current plan */}
      {isCurrentPlan && (
        <div className="absolute -top-3.5 left-1/2 transform -translate-x-1/2">
          <Badge
            variant="default"
            className="bg-accent text-accent-foreground border-primary/30"
          >
            {t('currentPlan')}
          </Badge>
        </div>
      )}

      <CardHeader>
        <CardTitle>
          <h3 className="font-medium">{plan.name}</h3>
        </CardTitle>

        {/* show price and price label */}
        <div className="flex flex-wrap items-baseline gap-2">
          <span className="my-4 block text-4xl font-semibold">
            {formattedPrice}
          </span>
          {priceLabel && <span className="text-2xl">{priceLabel}</span>}
          {originalYearlyAmount && price && (
            <span
              data-slot="original-yearly-price"
              className="text-lg font-normal text-muted-foreground decoration-1"
            >
              <span className="sr-only">
                {t('originalYearlyPrice', {
                  price: formatPrice(originalYearlyAmount, price.currency),
                })}
              </span>
              <s aria-hidden="true">
                {formatPrice(originalYearlyAmount, price.currency)}
              </s>
            </span>
          )}
        </div>

        {plan.description && (
          <CardDescription>{plan.description}</CardDescription>
        )}
        {plan.credits?.enable && (
          <div
            data-slot="plan-credit-summary"
            className="space-y-1 text-sm text-muted-foreground"
          >
            {monthlyCredits > 0 ? (
              <>
                <p className="text-base font-medium text-foreground">
                  {t('monthlyCredits', { credits: monthlyCredits })}
                </p>
                <p
                  data-slot="plan-credit-note"
                  className="text-xs font-normal leading-relaxed text-muted-foreground"
                >
                  {plan.credits.expireDays
                    ? t('creditValidityAndRollover', {
                        days: plan.credits.expireDays,
                      })
                    : t('creditsDoNotExpire')}
                </p>
              </>
            ) : (
              <p>{t('includedCredits', { credits: plan.credits.amount })}</p>
            )}
          </div>
        )}
      </CardHeader>

      {Boolean(
        hasTrialPeriod || plan.features?.length || plan.limits?.length
      ) && (
        <CardContent className="space-y-4">
          <hr className="border-dashed" />

          {/* show trial period if it exists */}
          {hasTrialPeriod && (
            <div className="my-4">
              <span
                className="inline-block px-2.5 py-1.5 text-xs font-medium rounded-md
            bg-accent text-accent-foreground border border-primary/30 shadow-sm"
              >
                {t('daysTrial', { days: price.trialPeriodDays as number })}
              </span>
            </div>
          )}

          {/* show features of this plan */}
          <ul className="list-outside space-y-4 text-sm">
            {plan.features?.map((feature, i) => (
              <li key={i} className="flex items-center gap-2">
                <CheckCircleIcon className="size-4 text-green-500 dark:text-green-400" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>

          {/* show limits of this plan */}
          <ul className="list-outside space-y-4 text-sm">
            {plan.limits?.map((limit, i) => (
              <li key={i} className="flex items-center gap-2">
                <XCircleIcon className="size-4 text-gray-500 dark:text-gray-400" />
                <span>{limit}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      )}
      <CardFooter className="mt-auto flex-col items-stretch">
        {/* show action buttons based on plans */}
        {plan.isFree ? (
          mounted && currentUser ? (
            <Button variant="outline" className="mt-4 w-full disabled">
              {t('getStartedForFree')}
            </Button>
          ) : (
            <LoginWrapper mode="modal" asChild callbackUrl={currentPath}>
              <Button variant="outline" className="mt-4 w-full">
                {t('getStartedForFree')}
              </Button>
            </LoginWrapper>
          )
        ) : isCurrentPlan ? (
          <Button
            disabled
            className="mt-4 w-full bg-accent text-accent-foreground hover:bg-accent border border-primary/30"
          >
            {t('yourCurrentPlan')}
          </Button>
        ) : canCheckout && price ? (
          mounted && currentUser ? (
            <CheckoutButton
              userId={currentUser.id}
              planId={plan.id}
              priceId={price.priceId}
              metadata={metadata}
              className="mt-4 w-full"
            >
              {plan.isLifetime ? t('getLifetimeAccess') : t('getStarted')}
            </CheckoutButton>
          ) : (
            <LoginWrapper mode="modal" asChild callbackUrl={currentPath}>
              <Button variant="default" className="mt-4 w-full">
                {t('getStarted')}
              </Button>
            </LoginWrapper>
          )
        ) : (
          <Button disabled className="mt-4 w-full">
            {t('notAvailable')}
          </Button>
        )}
        {price && (
          <div className="mt-3 space-y-1 text-xs leading-relaxed text-muted-foreground">
            <p>
              {price.type === PaymentTypes.SUBSCRIPTION
                ? t(
                    hasTrialPeriod
                      ? 'subscriptionAfterTrial'
                      : 'subscriptionRenewal',
                    {
                      price: formattedPrice,
                      period:
                        price.interval === PlanIntervals.YEAR
                          ? t('year')
                          : t('month'),
                    }
                  )
                : t('oneTimePurchase')}
            </p>
            {price.type === PaymentTypes.SUBSCRIPTION && (
              <p>
                {t('cancelInBilling')}{' '}
                <LocaleLink
                  href={Routes.SettingsBilling}
                  className="underline underline-offset-2 hover:text-foreground"
                >
                  {t('billingSettings')}
                </LocaleLink>
                .
              </p>
            )}
          </div>
        )}
      </CardFooter>
    </Card>
  );
}
