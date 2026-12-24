import { PaymentTypes, PlanIntervals, type PricePlan } from '@/payment/types';
import type { PaymentConfig, WebsiteConfig } from '@/types';

import { paymentPriceIds } from './payment-prices';
export { findPaymentPriceKey } from './payment-prices';

// 支付商由环境变量选择：stripe、creem、paypal、waffo 或 dodo
const paymentProvider = (process.env.NEXT_PUBLIC_PAYMENT_PROVIDER ||
  'waffo') as PaymentConfig['provider'];
const priceIds = paymentPriceIds[paymentProvider];

export const yearlyDiscountPercent = 20;

function subscriptionPlan(
  id: string,
  monthlyPriceId: string,
  yearlyPriceId: string,
  amount: number,
  credits: number
): PricePlan {
  return {
    id,
    prices: [
      {
        type: PaymentTypes.SUBSCRIPTION,
        priceId: monthlyPriceId,
        amount,
        currency: 'USD',
        interval: PlanIntervals.MONTH,
      },
      {
        type: PaymentTypes.SUBSCRIPTION,
        priceId: yearlyPriceId,
        disabled: !yearlyPriceId,
        // 年付打八折后向下取整到美元。
        amount:
          Math.floor((amount * 12 * (100 - yearlyDiscountPercent)) / 10_000) *
          100,
        currency: 'USD',
        interval: PlanIntervals.YEAR,
      },
    ],
    isFree: false,
    isLifetime: false,
    credits: { enable: true, amount: credits, expireDays: 365 },
  };
}
// 客服邮箱只改这一处，法律页面、联系入口和邮件收件人共用。
const legalSupportEmail = 'support@aitexture-generator.com';

// 所有站点共用的生成内容使用规则，避免营销页和条款出现不同口径。
export const commercialUseTerms =
  'Subject to these terms and applicable law, users on a paid plan may use generated content for personal or commercial purposes. Users relying only on free access may use generated content solely for personal and other non-commercial purposes unless we expressly state otherwise.';

/**
 * website config, without translations
 *
 * docs:
 * https://mksaas.com/docs/config/website
 */
export const websiteConfig: WebsiteConfig = {
  // 新站上线前只需填写会随网站变化的公开信息。
  legal: {
    supportEmail: legalSupportEmail,
    // 政策真正发布或更新的日期。
    lastUpdated: '2026-09-24',
  },
  ui: {
    mode: {
      defaultMode: 'light',
      enableSwitch: true,
    },
  },
  metadata: {
    images: {
      ogImage: '/images/texture-home/social-preview.jpg',
      logoLight: '/texture-studio.svg',
    },
    social: {
      github: 'https://github.com/MkSaaSHQ',
      twitter: 'https://mksaas.link/twitter',
      blueSky: 'https://mksaas.link/bsky',
      discord: 'https://mksaas.link/discord',
      mastodon: 'https://mksaas.link/mastodon',
      linkedin: 'https://mksaas.link/linkedin',
      youtube: 'https://mksaas.link/youtube',
    },
  },
  features: {
    enableUpgradeCard: true,
    enableUpdateAvatar: true,
    enableDatafastRevenueTrack: false,
    enableCrispChat: false,
    enableTurnstileCaptcha: false,
  },
  affiliates: {
    enable: false,
    provider: 'affonso',
  },
  analytics: {
    enableVercelAnalytics: false,
    enableSpeedInsights: false,
  },
  apikeys: {
    enable: false,
  },
  auth: {
    enableGoogleLogin: true,
    enableGithubLogin: false,
    enableCredentialLogin: true,
    requireEmailVerification: false,
    enableDeleteUser: false,
  },
  i18n: {
    defaultLocale: 'en',
    locales: {
      en: {
        flag: '🇺🇸',
        name: 'English',
        hreflang: 'en',
      },
    },
  },
  blog: {
    enable: false,
    paginationSize: 6,
    relatedPostsSize: 3,
  },
  docs: {
    enable: false,
  },
  mail: {
    enable: true,
    provider: 'resend',
    // 默认与客服邮箱共用一个地址；上线前在 Resend 验证发信域名。
    fromEmail: legalSupportEmail,
    supportEmail: legalSupportEmail,
  },
  newsletter: {
    enable: true,
    provider: 'resend',
    autoSubscribeAfterSignUp: true,
  },
  notification: {
    enable: true,
    provider: 'feishu',
  },
  storage: {
    enable: true,
    provider: 's3',
  },
  payment: {
    provider: paymentProvider,
  },
  price: {
    plans: {
      starter: subscriptionPlan(
        'starter',
        priceIds.starterMonthly ?? '',
        priceIds.starterYearly ?? '',
        990,
        200
      ),
      creator: subscriptionPlan(
        'creator',
        priceIds.creatorMonthly ?? '',
        priceIds.creatorYearly ?? '',
        1990,
        500
      ),
      studio: subscriptionPlan(
        'studio',
        priceIds.studioMonthly ?? '',
        priceIds.studioYearly ?? '',
        3990,
        1200
      ),
      free: {
        id: 'free',
        prices: [],
        isFree: true,
        isLifetime: false,
        credits: {
          enable: false,
          amount: 50,
          expireDays: 30,
        },
      },
      pro: {
        id: 'pro',
        prices: [
          {
            type: PaymentTypes.SUBSCRIPTION,
            priceId: priceIds.proMonthly,
            disabled: true,
            amount: 990,
            currency: 'USD',
            interval: PlanIntervals.MONTH,
          },
          {
            type: PaymentTypes.SUBSCRIPTION,
            priceId: priceIds.proYearly,
            disabled: true,
            amount: 9900,
            currency: 'USD',
            interval: PlanIntervals.YEAR,
          },
        ],
        isFree: false,
        isLifetime: false,
        popular: true,
        credits: {
          enable: true,
          amount: 1000,
          expireDays: 365,
        },
      },
      lifetime: {
        id: 'lifetime',
        prices: [
          {
            type: PaymentTypes.ONE_TIME,
            priceId: priceIds.lifetime,
            disabled: true,
            amount: 19900,
            currency: 'USD',
            allowPromotionCode: true,
          },
        ],
        isFree: false,
        isLifetime: true,
        credits: {
          enable: true,
          amount: 1000,
          expireDays: 30,
        },
      },
    },
  },
  credits: {
    enableCredits: true,
    enablePackagesForFreePlan: false,
    registerGiftCredits: {
      enable: false,
      amount: 50,
      expireDays: 30,
    },
    packages: {
      basic: {
        id: 'basic',
        popular: false,
        amount: 100,
        expireDays: 30,
        price: {
          priceId: priceIds.creditsBasic,
          amount: 990,
          currency: 'USD',
          allowPromotionCode: true,
        },
      },
      standard: {
        id: 'standard',
        popular: true,
        amount: 200,
        expireDays: 30,
        price: {
          priceId: priceIds.creditsStandard,
          amount: 1490,
          currency: 'USD',
          allowPromotionCode: true,
        },
      },
      premium: {
        id: 'premium',
        popular: false,
        amount: 500,
        expireDays: 30,
        price: {
          priceId: priceIds.creditsPremium,
          amount: 3990,
          currency: 'USD',
          allowPromotionCode: true,
        },
      },
      enterprise: {
        id: 'enterprise',
        popular: false,
        amount: 1000,
        expireDays: 30,
        price: {
          priceId: priceIds.creditsEnterprise,
          amount: 6990,
          currency: 'USD',
          allowPromotionCode: true,
        },
      },
    },
  },
};
