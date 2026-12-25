import { Footer } from '@/components/layout/footer';
import { Navbar } from '@/components/layout/navbar';
import { routing } from '@/i18n/routing';
import { notFound } from 'next/navigation';
import { hasLocale, type Locale } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import type { ReactNode } from 'react';

export default async function MarketingLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: Locale }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return (
    <div id="page-top" className="flex flex-col min-h-screen">
      <Navbar scroll={true} />
      <main className="route-transition-main flex-1">{children}</main>
      <Footer />
    </div>
  );
}
