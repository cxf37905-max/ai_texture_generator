import { Analytics } from '@/analytics/analytics';
import { fontInter, fontNotoSansMono, fontNotoSerif } from '@/assets/fonts';
import { GeistPixelSquare } from 'geist/font/pixel';
import AffonsoScript from '@/components/affiliate/affonso';
import PromotekitScript from '@/components/affiliate/promotekit';
import { RouteTransitions } from '@/components/layout/route-transitions';
import { TailwindIndicator } from '@/components/layout/tailwind-indicator';
import { routing } from '@/i18n/routing';
import { cn } from '@/lib/utils';
import { type Locale, NextIntlClientProvider, hasLocale } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import { Suspense, type ReactNode } from 'react';
import { Toaster } from 'sonner';
import { Providers } from './providers';

import '@/styles/globals.css';

interface LocaleLayoutProps {
  children: ReactNode;
  params: Promise<{ locale: Locale }>;
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const dynamicParams = false;

/**
 * 1. Locale Layout
 * https://next-intl.dev/docs/getting-started/app-router/with-i18n-routing#layout
 *
 * 2. NextIntlClientProvider
 * https://next-intl.dev/docs/usage/configuration#nextintlclientprovider
 */
export default async function LocaleLayout({
  children,
  params,
}: LocaleLayoutProps) {
  const { locale } = await params;

  // Ensure that the incoming `locale` is valid
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  // Enable static rendering for this layout
  // https://next-intl.dev/docs/getting-started/app-router/with-i18n-routing#static-rendering
  setRequestLocale(locale);

  return (
    <html
      suppressHydrationWarning
      lang={locale}
      data-scroll-behavior="smooth"
      className={cn(fontInter.variable, GeistPixelSquare.variable)}
    >
      <head>
        <AffonsoScript />
        <PromotekitScript />
        <noscript>
          {/* 原有首页入场动画的无 JS 兜底，不影响正常动画或元数据。 */}
          <style>{`
            #hero [style*="opacity:0;"], #hero [style*="opacity: 0;"],
            #hero [style$="opacity:0"], #hero [style$="opacity: 0"],
            .reveal-hidden {
              opacity: 1 !important;
              transform: none !important;
              filter: none !important;
            }
          `}</style>
        </noscript>
      </head>
      <body
        className={cn(
          'size-full font-sans antialiased',
          fontNotoSerif.variable,
          fontNotoSansMono.variable
        )}
      >
        <NuqsAdapter>
          <NextIntlClientProvider>
            <Providers>
              <Suspense fallback={null}>
                <RouteTransitions />
              </Suspense>
              {children}

              <Toaster richColors position="top-right" offset={64} />
              <TailwindIndicator />
              <Analytics />
            </Providers>
          </NextIntlClientProvider>
        </NuqsAdapter>
      </body>
    </html>
  );
}
