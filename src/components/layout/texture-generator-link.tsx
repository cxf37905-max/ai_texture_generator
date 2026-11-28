'use client';

import { LocaleLink, useLocalePathname } from '@/i18n/navigation';
import { Routes } from '@/routes';
import type { ComponentProps } from 'react';

export function TextureGeneratorLink({
  section = 'generator',
  ...props
}: Omit<ComponentProps<'a'>, 'href'> & {
  section?: 'generator' | 'how-it-works' | 'workflows' | 'pricing' | 'faq';
}) {
  const generatorAnchor = `#${section}`;
  const pathname = useLocalePathname();
  if (pathname === Routes.Root) return <a href={generatorAnchor} {...props} />;

  return <LocaleLink href={`${Routes.Root}${generatorAnchor}`} {...props} />;
}
