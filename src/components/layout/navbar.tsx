'use client';

import { LoginWrapper } from '@/components/auth/login-wrapper';
import { BrandWordmark } from '@/components/layout/brand-wordmark';
import Container from '@/components/layout/container';
import { CreditsBalanceButton } from '@/components/layout/credits-balance-button';
import { MyTexturesButton } from '@/components/layout/my-textures-button';
import { Logo } from '@/components/layout/logo';
import { ModeSwitcher } from '@/components/layout/mode-switcher';
import { NavbarMobile } from '@/components/layout/navbar-mobile';
import { NavbarPageLink } from '@/components/layout/navbar-page-link';
import { TextureGeneratorLink } from '@/components/layout/texture-generator-link';
import { homepageNavigation } from '@/config/navbar-config';
import { buttonVariants } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useScroll } from '@/hooks/use-scroll';
import { authClient } from '@/lib/auth-client';
import { cn } from '@/lib/utils';
import { Routes } from '@/routes';
import { useTranslations } from 'next-intl';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import LocaleSwitcher from './locale-switcher';

const UserButton = dynamic(
  () => import('./user-button').then((module) => module.UserButton),
  { loading: () => <Skeleton className="size-9 rounded-full" /> }
);

interface NavBarProps {
  scroll?: boolean;
}

export function Navbar({ scroll = true }: NavBarProps) {
  const t = useTranslations();
  const scrolled = useScroll(50);
  const [hasCheckedSession, setHasCheckedSession] = useState(false);
  const { data: session, isPending } = authClient.useSession();
  const currentUser = session?.user;
  const showBarBg = scroll && scrolled;

  // 首次检查后保留账号区，切回浏览器重新检查时不再显示占位。
  useEffect(() => {
    if (!isPending) setHasCheckedSession(true);
  }, [isPending]);

  return (
    <header className="sticky inset-x-0 top-0 z-40 bg-background py-4 lg:py-[18px]">
      {showBarBg && (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 border-b"
          aria-hidden="true"
        />
      )}
      <div className="relative z-10">
        <Container className="max-w-[1328px] px-[18px] sm:px-6">
          {/* desktop navbar */}
          <nav
            aria-label="Main navigation"
            className="hidden lg:grid lg:grid-cols-[1fr_auto_1fr] lg:items-center lg:gap-4"
          >
            <NavbarPageLink
              href={Routes.Root}
              aria-label="Home"
              className="flex items-center gap-2 justify-self-start"
            >
              <Logo />
              <BrandWordmark name={t('Metadata.name')} />
            </NavbarPageLink>

            <div className="flex">
              {homepageNavigation.map(({ key, section }) => (
                <TextureGeneratorLink
                  key={key}
                  section={section}
                  className="inline-flex h-9 items-center rounded-md px-3 text-[14px] transition-colors hover:bg-accent hover:text-accent-foreground"
                >
                  {t(`Marketing.navbar.${key}.title`)}
                </TextureGeneratorLink>
              ))}
            </div>

            <div className="flex items-center gap-3 justify-self-end">
              {currentUser && (
                <MyTexturesButton
                  key={currentUser.id}
                  userId={currentUser.id}
                />
              )}
              {currentUser && <CreditsBalanceButton />}
              <ModeSwitcher />
              <LocaleSwitcher />
              {!hasCheckedSession ? (
                <Skeleton className="size-8 rounded-full" />
              ) : currentUser ? (
                <UserButton user={currentUser} />
              ) : (
                <>
                  <LoginWrapper mode="modal" asChild>
                    <button
                      type="button"
                      className={cn(
                        buttonVariants({
                          variant: 'outline',
                          size: 'sm',
                        }),
                        'h-9 cursor-pointer rounded-full px-4 text-[13px]'
                      )}
                    >
                      {t('Common.login')}
                    </button>
                  </LoginWrapper>
                  <LoginWrapper mode="modal" initialView="register" asChild>
                    <button
                      type="button"
                      className={cn(
                        buttonVariants({ size: 'sm' }),
                        'h-9 cursor-pointer rounded-full px-4 text-[13px]'
                      )}
                    >
                      {t('Common.signUp')}
                    </button>
                  </LoginWrapper>
                </>
              )}
            </div>
          </nav>

          {/* mobile navbar */}
          <NavbarMobile
            className="lg:hidden"
            currentUser={currentUser}
            showAccountPlaceholder={!hasCheckedSession}
          />
        </Container>
      </div>
    </header>
  );
}
