'use client';

import dynamic from 'next/dynamic';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import {
  LocaleLink,
  useLocalePathname,
  useLocaleRouter,
} from '@/i18n/navigation';
import { Routes } from '@/routes';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

function AuthFormSkeleton() {
  return (
    <div className="space-y-5 p-7" aria-busy="true">
      <Skeleton className="mx-auto size-10 rounded-lg" />
      <Skeleton className="mx-auto h-6 w-40" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
    </div>
  );
}

const LoginForm = dynamic(
  () =>
    import('@/components/auth/login-form').then((module) => module.LoginForm),
  { loading: AuthFormSkeleton }
);
const RegisterForm = dynamic(
  () =>
    import('@/components/auth/register-form').then(
      (module) => module.RegisterForm
    ),
  { loading: AuthFormSkeleton }
);

interface LoginWrapperProps {
  children: React.ReactNode;
  mode?: 'modal' | 'redirect';
  asChild?: boolean;
  callbackUrl?: string;
  initialView?: 'login' | 'register';
  portalContainer?: HTMLElement | null;
  beforeOpen?: () => Promise<boolean>;
  onOpenChange?: (open: boolean) => void;
}

export const LoginWrapper = ({
  children,
  mode = 'redirect',
  asChild,
  callbackUrl,
  initialView = 'login',
  portalContainer,
  beforeOpen,
  onOpenChange,
}: LoginWrapperProps) => {
  const router = useLocaleRouter();
  const pathname = useLocalePathname();
  const t = useTranslations('AuthPage.common');
  const auth = useTranslations('AuthPage');
  const [mounted, setMounted] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [authView, setAuthView] = useState(initialView);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleLogin = () => {
    // append callbackUrl as a query parameter if provided
    const loginPath = callbackUrl
      ? `${Routes.Login}?callbackUrl=${encodeURIComponent(callbackUrl)}`
      : `${Routes.Login}`;
    router.push(loginPath);
  };

  // Keep the trigger markup stable during hydration. Once mounted, enhance it
  // with dialog or redirect behavior.
  if (!mounted) {
    return <>{children}</>;
  }

  if (mode === 'modal') {
    function updateModalOpen(open: boolean) {
      if (open && beforeOpen) {
        void beforeOpen().then((ready) => {
          if (ready) {
            setIsModalOpen(true);
            onOpenChange?.(true);
          }
        });
        return;
      }
      setIsModalOpen(open);
      onOpenChange?.(open);
      if (!open) setAuthView(initialView);
    }
    const onAuthenticated =
      pathname === Routes.Root ? () => updateModalOpen(false) : undefined;
    return (
      <Dialog open={isModalOpen} onOpenChange={updateModalOpen}>
        <DialogTrigger asChild={asChild}>{children}</DialogTrigger>
        <DialogContent
          portalContainer={portalContainer}
          aria-describedby={undefined}
          className="max-h-[calc(100dvh-2rem)] gap-0 overflow-y-auto rounded-2xl bg-card p-0 shadow-xl sm:max-w-[440px]"
        >
          <DialogTitle className="sr-only">
            {authView === 'login'
              ? auth('login.title')
              : auth('register.title')}
          </DialogTitle>
          {isModalOpen &&
            (authView === 'login' ? (
              <LoginForm
                callbackUrl={callbackUrl}
                className="border-0 bg-transparent ring-0"
                onAuthenticated={onAuthenticated}
                onSwitchToRegister={() => setAuthView('register')}
              />
            ) : (
              <>
                <RegisterForm
                  callbackUrl={callbackUrl}
                  className="border-0 bg-transparent ring-0"
                  onAuthenticated={onAuthenticated}
                  onSwitchToLogin={() => setAuthView('login')}
                />
                <div className="px-6 pb-5 text-center text-xs leading-relaxed text-muted-foreground text-balance">
                  {t('byClickingContinue')}
                  <LocaleLink
                    href={Routes.TermsOfService}
                    className="underline underline-offset-4 hover:text-primary"
                  >
                    {t('termsOfService')}
                  </LocaleLink>{' '}
                  {t('and')}{' '}
                  <LocaleLink
                    href={Routes.PrivacyPolicy}
                    className="underline underline-offset-4 hover:text-primary"
                  >
                    {t('privacyPolicy')}
                  </LocaleLink>
                </div>
              </>
            ))}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <span onClick={handleLogin} className="cursor-pointer">
      {children}
    </span>
  );
};
