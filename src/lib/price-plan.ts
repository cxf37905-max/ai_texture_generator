import { websiteConfig } from '@/config/website';
import { findPaymentPriceKey } from '@/config/website';
import type { Price, PricePlan } from '@/payment/types';

/**
 * Get all price plans (without translations, like name/description/features)
 * NOTICE: This function can be used in server or client components.
 * @returns Array of price plans
 */
export const getAllPricePlans = (): PricePlan[] => {
  return Object.values(websiteConfig.price.plans);
};

/**
 * Get plan by plan ID
 * @param planId Plan ID
 * @returns Plan or undefined if not found
 */
export const findPlanByPlanId = (planId: string): PricePlan | undefined => {
  return getAllPricePlans().find((plan) => plan.id === planId);
};

/**
 * Find plan by price ID
 * @param priceId Price ID (Stripe price ID)
 * @returns Plan or undefined if not found
 */
export const findPlanByPriceId = (priceId: string): PricePlan | undefined => {
  if (!priceId) return undefined;
  const plans = getAllPricePlans();
  for (const plan of plans) {
    const matchingPrice = plan.prices.find(
      (price) => price.priceId === priceId
    );
    if (matchingPrice) {
      return plan;
    }
  }
  const key = findPaymentPriceKey(priceId)?.key;
  if (key === 'lifetime') return plans.find((plan) => plan.isLifetime);
  const subscription = /^(.*)(Monthly|Yearly)$/.exec(key ?? '');
  return subscription
    ? plans.find((plan) => plan.id === subscription[1])
    : undefined;
};

export const findConfiguredPriceById = (priceId: string): Price | undefined => {
  if (!priceId) return undefined;
  const currentPrice = getAllPricePlans()
    .flatMap((plan) => plan.prices)
    .find((price) => price.priceId === priceId);
  if (currentPrice) return currentPrice;
  const key = findPaymentPriceKey(priceId)?.key;
  const plan = findPlanByPriceId(priceId);
  if (!key || !plan) return undefined;
  const interval = key.endsWith('Yearly') ? 'year' : 'month';
  const price =
    key === 'lifetime'
      ? plan.prices[0]
      : plan.prices.find((price) => price.interval === interval);
  // 保留原支付商的产品编号，仅从站内套餐读取业务规则。
  return price ? { ...price, priceId } : undefined;
};

/**
 * Find price in a plan by ID
 * @param planId Plan ID
 * @param priceId Price ID (Stripe price ID)
 * @returns Price or undefined if not found
 */
export const findPriceInPlan = (
  planId: string,
  priceId: string
): Price | undefined => {
  const plan = findPlanByPlanId(planId);
  if (!plan) {
    console.error(`findPriceInPlan, Plan with ID ${planId} not found`);
    return undefined;
  }
  return plan.prices.find((price) => price.priceId === priceId);
};
