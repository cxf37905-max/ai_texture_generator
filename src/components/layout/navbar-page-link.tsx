'use client';

import { LocaleLink, useLocalePathname } from '@/i18n/navigation';
import { Routes } from '@/routes';
import type { ComponentProps } from 'react';

export function NavbarPageLink({
  href,
  onClick,
  ...props
}: Omit<ComponentProps<'a'>, 'href'> & {
  href: Routes.Root | Routes.Pricing;
}) {
  const pathname = useLocalePathname();
  if (pathname === href) {
    return (
      <a
        href="#page-top"
        {...props}
        onClick={(event) => {
          onClick?.(event);
          if (
            event.defaultPrevented ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
          )
            return;
          event.preventDefault();
          if (window.location.hash) {
            const { pathname, search } = window.location;
            window.history.replaceState(null, '', pathname + search);
          }
          const reduceMotion = window.matchMedia(
            '(prefers-reduced-motion: reduce)'
          ).matches;
          window.scrollTo({
            top: 0,
            behavior: reduceMotion ? 'instant' : 'smooth',
          });
        }}
      />
    );
  }

  return (
    <LocaleLink
      href={href}
      data-route-home={href === Routes.Root ? '' : undefined}
      onClick={onClick}
      {...props}
    />
  );
}
