import HeroSection from '@/components/blocks/hero/hero';
import { HomepageContent } from '@/components/blocks/texture-home/homepage-content';
import CrispChat from '@/components/chatbox/crisp-chat';
import { PaymentReturnSync } from '@/components/payment/payment-return-sync';
import { constructMetadata } from '@/lib/metadata';
import type { Metadata } from 'next';
import type { Locale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Suspense } from 'react';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}): Promise<Metadata | undefined> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Metadata' });
  return constructMetadata({
    title: t('title'),
    description: t('description'),
    locale,
    pathname: '',
  });
}

// Keep the public page static. Session and payment state load on the client.
export const dynamic = 'error';

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: Locale }>;
}) {
  setRequestLocale((await params).locale);
  return (
    <>
      <Suspense fallback={null}>
        <PaymentReturnSync />
      </Suspense>
      <HeroSection />
      <HomepageContent />
      <CrispChat />
    </>
  );
}
