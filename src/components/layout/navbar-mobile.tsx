'use client';

import { BrandWordmark } from '@/components/layout/brand-wordmark';
import { CreditsBalanceButton } from '@/components/layout/credits-balance-button';
import { MyTexturesButton } from '@/components/layout/my-textures-button';
import LocaleSelector from '@/components/layout/locale-selector';
import { Logo } from '@/components/layout/logo';
import { ModeSwitcherHorizontal } from '@/components/layout/mode-switcher-horizontal';
import { NavbarPageLink } from '@/components/layout/navbar-page-link';
import { TextureGeneratorLink } from '@/components/layout/texture-generator-link';
import { homepageNavigation } from '@/config/navbar-config';
import { Button, buttonVariants } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { LocaleLink, useLocalePathname } from '@/i18n/navigation';
import { cn } from '@/lib/utils';
import { Routes } from '@/routes';
import type { User } from 'better-auth';
import { MenuIcon, XIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';

const UserButtonMobile = dynamic(
  () =>
    import('./user-button-mobile').then((module) => module.UserButtonMobile),
  { loading: () => <Skeleton className="size-8 rounded-full" /> }
);

interface NavbarMobileProps extends React.HTMLAttributes<HTMLDivElement> {
  currentUser?: User;
  showAccountPlaceholder: boolean;
}

export function NavbarMobile({
  className,
  currentUser,
  showAccountPlaceholder,
  ...props
}: NavbarMobileProps) {
  const t = useTranslations();
  const localePathname = useLocalePathname();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  // 等页面接管完成后显示菜单，切换页面时收起菜单。
  useEffect(() => {
    setMounted(true);
    setOpen(false);
  }, [localePathname]);

  if (!mounted) return null;

  return (
    <>
      <div
        className={cn('flex items-center justify-between', className)}
        {...props}
      >
        <NavbarPageLink
          href={Routes.Root}
          aria-label="Home"
          className="flex items-center gap-2"
        >
          <Logo />
          <BrandWordmark name={t('Metadata.name')} />
        </NavbarPageLink>

        <div className="flex items-center gap-2">
          {currentUser && (
            <MyTexturesButton key={currentUser.id} userId={currentUser.id} />
          )}
          {currentUser && <CreditsBalanceButton />}
          {showAccountPlaceholder ? (
            <Skeleton className="size-8 rounded-full" />
          ) : currentUser ? (
            <UserButtonMobile user={currentUser} />
          ) : null}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-expanded={open}
            aria-label="Toggle menu"
            onClick={() => setOpen((o) => !o)}
            className="size-8 rounded-md border"
          >
            {open ? (
              <XIcon className="size-4" />
            ) : (
              <MenuIcon className="size-4" />
            )}
          </Button>
        </div>
      </div>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          className="fixed inset-0 top-16 z-50 flex flex-col overflow-y-auto bg-background animate-in fade-in-0 duration-200"
        >
          <div className="flex flex-1 flex-col items-start gap-4 p-4">
            {!currentUser && (
              <div className="flex w-full flex-col gap-4">
                <Button asChild variant="outline" size="lg" className="w-full">
                  <LocaleLink
                    href={Routes.Login}
                    onClick={() => setOpen(false)}
                  >
                    {t('Common.login')}
                  </LocaleLink>
                </Button>
                <LocaleLink
                  href={Routes.Register}
                  onClick={() => setOpen(false)}
                  className={cn(buttonVariants({ size: 'lg' }), 'w-full')}
                >
                  {t('Common.signUp')}
                </LocaleLink>
              </div>
            )}

            {homepageNavigation.map(({ key, section }) => (
              <TextureGeneratorLink
                key={key}
                section={section}
                onClick={() => setOpen(false)}
                className="flex min-h-11 w-full items-center rounded-md p-2 text-base text-muted-foreground transition-colors hover:text-foreground"
              >
                {t(`Marketing.navbar.${key}.title`)}
              </TextureGeneratorLink>
            ))}

            <div className="mt-auto w-full border-t border-border/50 p-4 flex items-center justify-between">
              <LocaleSelector />
              <ModeSwitcherHorizontal />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
