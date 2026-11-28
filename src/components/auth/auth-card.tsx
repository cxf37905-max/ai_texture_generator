'use client';

import { BottomLink } from '@/components/auth/bottom-link';
import { Logo } from '@/components/layout/logo';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from '@/components/ui/card';
import { LocaleLink } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

interface AuthCardProps {
  children: React.ReactNode;
  headerLabel: string;
  bottomButtonLabel: string;
  bottomButtonHref: string;
  bottomButtonAction?: () => void;
  className?: string;
}

export const AuthCard = ({
  children,
  headerLabel,
  bottomButtonLabel,
  bottomButtonHref,
  bottomButtonAction,
  className,
}: AuthCardProps) => {
  return (
    <Card
      className={cn('gap-5 border border-border pt-6 shadow-xs', className)}
    >
      <CardHeader className="flex flex-col items-center gap-3 text-center">
        <LocaleLink href="/" prefetch={false}>
          <Logo className="size-10" />
        </LocaleLink>
        <h2 className="text-2xl font-semibold tracking-tight">{headerLabel}</h2>
      </CardHeader>
      <CardContent className="px-6 sm:px-7 [&_input]:h-10 [&_input]:bg-background [&_button[type=submit]]:h-10">
        {children}
      </CardContent>
      <CardFooter className="justify-center bg-muted/60 px-6">
        <BottomLink
          label={bottomButtonLabel}
          href={bottomButtonHref}
          onAction={bottomButtonAction}
        />
      </CardFooter>
    </Card>
  );
};
