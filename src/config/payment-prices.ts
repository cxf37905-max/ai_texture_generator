import type { PaymentConfig } from '@/types';

// 未使用的支付商可留空；有存量订阅的支付商须保留原产品编号。
export const paymentPriceIds: Record<
  NonNullable<PaymentConfig['provider']>,
  Record<string, string>
> = {
  stripe: {
    starterMonthly: process.env.NEXT_PUBLIC_STRIPE_PRICE_STARTER_MONTHLY ?? '',
    starterYearly: process.env.NEXT_PUBLIC_STRIPE_PRICE_STARTER_YEARLY ?? '',
    creatorMonthly: process.env.NEXT_PUBLIC_STRIPE_PRICE_CREATOR_MONTHLY ?? '',
    creatorYearly: process.env.NEXT_PUBLIC_STRIPE_PRICE_CREATOR_YEARLY ?? '',
    studioMonthly: process.env.NEXT_PUBLIC_STRIPE_PRICE_STUDIO_MONTHLY ?? '',
    studioYearly: process.env.NEXT_PUBLIC_STRIPE_PRICE_STUDIO_YEARLY ?? '',
    proMonthly: process.env.NEXT_PUBLIC_STRIPE_PRICE_PRO_MONTHLY ?? '',
    proYearly: process.env.NEXT_PUBLIC_STRIPE_PRICE_PRO_YEARLY ?? '',
    lifetime: process.env.NEXT_PUBLIC_STRIPE_PRICE_LIFETIME ?? '',
    creditsBasic: process.env.NEXT_PUBLIC_STRIPE_PRICE_CREDITS_BASIC ?? '',
    creditsStandard:
      process.env.NEXT_PUBLIC_STRIPE_PRICE_CREDITS_STANDARD ?? '',
    creditsPremium: process.env.NEXT_PUBLIC_STRIPE_PRICE_CREDITS_PREMIUM ?? '',
    creditsEnterprise:
      process.env.NEXT_PUBLIC_STRIPE_PRICE_CREDITS_ENTERPRISE ?? '',
  },
  creem: {
    starterMonthly: process.env.NEXT_PUBLIC_CREEM_PRODUCT_STARTER_MONTHLY ?? '',
    starterYearly: process.env.NEXT_PUBLIC_CREEM_PRODUCT_STARTER_YEARLY ?? '',
    creatorMonthly: process.env.NEXT_PUBLIC_CREEM_PRODUCT_CREATOR_MONTHLY ?? '',
    creatorYearly: process.env.NEXT_PUBLIC_CREEM_PRODUCT_CREATOR_YEARLY ?? '',
    studioMonthly: process.env.NEXT_PUBLIC_CREEM_PRODUCT_STUDIO_MONTHLY ?? '',
    studioYearly: process.env.NEXT_PUBLIC_CREEM_PRODUCT_STUDIO_YEARLY ?? '',
    proMonthly: process.env.NEXT_PUBLIC_CREEM_PRODUCT_PRO_MONTHLY ?? '',
    proYearly: process.env.NEXT_PUBLIC_CREEM_PRODUCT_PRO_YEARLY ?? '',
    lifetime: process.env.NEXT_PUBLIC_CREEM_PRODUCT_LIFETIME ?? '',
    creditsBasic: process.env.NEXT_PUBLIC_CREEM_PRODUCT_CREDITS_BASIC ?? '',
    creditsStandard:
      process.env.NEXT_PUBLIC_CREEM_PRODUCT_CREDITS_STANDARD ?? '',
    creditsPremium: process.env.NEXT_PUBLIC_CREEM_PRODUCT_CREDITS_PREMIUM ?? '',
    creditsEnterprise:
      process.env.NEXT_PUBLIC_CREEM_PRODUCT_CREDITS_ENTERPRISE ?? '',
  },
  paypal: {
    starterMonthly: process.env.NEXT_PUBLIC_PAYPAL_PLAN_STARTER_MONTHLY ?? '',
    starterYearly: process.env.NEXT_PUBLIC_PAYPAL_PLAN_STARTER_YEARLY ?? '',
    creatorMonthly: process.env.NEXT_PUBLIC_PAYPAL_PLAN_CREATOR_MONTHLY ?? '',
    creatorYearly: process.env.NEXT_PUBLIC_PAYPAL_PLAN_CREATOR_YEARLY ?? '',
    studioMonthly: process.env.NEXT_PUBLIC_PAYPAL_PLAN_STUDIO_MONTHLY ?? '',
    studioYearly: process.env.NEXT_PUBLIC_PAYPAL_PLAN_STUDIO_YEARLY ?? '',
    proMonthly: process.env.NEXT_PUBLIC_PAYPAL_PLAN_PRO_MONTHLY ?? '',
    proYearly: process.env.NEXT_PUBLIC_PAYPAL_PLAN_PRO_YEARLY ?? '',
    lifetime:
      process.env.NEXT_PUBLIC_PAYPAL_PRICE_LIFETIME ?? 'paypal_lifetime',
    creditsBasic:
      process.env.NEXT_PUBLIC_PAYPAL_PRICE_CREDITS_BASIC ??
      'paypal_credits_basic',
    creditsStandard:
      process.env.NEXT_PUBLIC_PAYPAL_PRICE_CREDITS_STANDARD ??
      'paypal_credits_standard',
    creditsPremium:
      process.env.NEXT_PUBLIC_PAYPAL_PRICE_CREDITS_PREMIUM ??
      'paypal_credits_premium',
    creditsEnterprise:
      process.env.NEXT_PUBLIC_PAYPAL_PRICE_CREDITS_ENTERPRISE ??
      'paypal_credits_enterprise',
  },
  waffo: {
    starterMonthly: process.env.NEXT_PUBLIC_WAFFO_PRODUCT_STARTER_MONTHLY ?? '',
    starterYearly: process.env.NEXT_PUBLIC_WAFFO_PRODUCT_STARTER_YEARLY ?? '',
    creatorMonthly: process.env.NEXT_PUBLIC_WAFFO_PRODUCT_CREATOR_MONTHLY ?? '',
    creatorYearly: process.env.NEXT_PUBLIC_WAFFO_PRODUCT_CREATOR_YEARLY ?? '',
    studioMonthly: process.env.NEXT_PUBLIC_WAFFO_PRODUCT_STUDIO_MONTHLY ?? '',
    studioYearly: process.env.NEXT_PUBLIC_WAFFO_PRODUCT_STUDIO_YEARLY ?? '',
    proMonthly: process.env.NEXT_PUBLIC_WAFFO_PRODUCT_PRO_MONTHLY ?? '',
    proYearly: process.env.NEXT_PUBLIC_WAFFO_PRODUCT_PRO_YEARLY ?? '',
    lifetime: process.env.NEXT_PUBLIC_WAFFO_PRODUCT_LIFETIME ?? '',
    creditsBasic: process.env.NEXT_PUBLIC_WAFFO_PRODUCT_CREDITS_BASIC ?? '',
    creditsStandard:
      process.env.NEXT_PUBLIC_WAFFO_PRODUCT_CREDITS_STANDARD ?? '',
    creditsPremium: process.env.NEXT_PUBLIC_WAFFO_PRODUCT_CREDITS_PREMIUM ?? '',
    creditsEnterprise:
      process.env.NEXT_PUBLIC_WAFFO_PRODUCT_CREDITS_ENTERPRISE ?? '',
  },
  dodo: {
    starterMonthly: process.env.NEXT_PUBLIC_DODO_PRODUCT_STARTER_MONTHLY ?? '',
    starterYearly: process.env.NEXT_PUBLIC_DODO_PRODUCT_STARTER_YEARLY ?? '',
    creatorMonthly: process.env.NEXT_PUBLIC_DODO_PRODUCT_CREATOR_MONTHLY ?? '',
    creatorYearly: process.env.NEXT_PUBLIC_DODO_PRODUCT_CREATOR_YEARLY ?? '',
    studioMonthly: process.env.NEXT_PUBLIC_DODO_PRODUCT_STUDIO_MONTHLY ?? '',
    studioYearly: process.env.NEXT_PUBLIC_DODO_PRODUCT_STUDIO_YEARLY ?? '',
    proMonthly: process.env.NEXT_PUBLIC_DODO_PRODUCT_PRO_MONTHLY ?? '',
    proYearly: process.env.NEXT_PUBLIC_DODO_PRODUCT_PRO_YEARLY ?? '',
    lifetime: process.env.NEXT_PUBLIC_DODO_PRODUCT_LIFETIME ?? '',
    creditsBasic: process.env.NEXT_PUBLIC_DODO_PRODUCT_CREDITS_BASIC ?? '',
    creditsStandard:
      process.env.NEXT_PUBLIC_DODO_PRODUCT_CREDITS_STANDARD ?? '',
    creditsPremium: process.env.NEXT_PUBLIC_DODO_PRODUCT_CREDITS_PREMIUM ?? '',
    creditsEnterprise:
      process.env.NEXT_PUBLIC_DODO_PRODUCT_CREDITS_ENTERPRISE ?? '',
  },
};

export function findPaymentPriceKey(priceId: string) {
  if (!priceId) return null;
  for (const [provider, prices] of Object.entries(paymentPriceIds)) {
    const key = Object.keys(prices).find((name) => prices[name] === priceId);
    if (key)
      return {
        provider: provider as NonNullable<PaymentConfig['provider']>,
        key,
      };
  }
  return null;
}
