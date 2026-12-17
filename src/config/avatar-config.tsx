'use client';

import { Routes } from '@/routes';
import type { MenuItem } from '@/types';
import {
  CreditCardIcon,
  LayoutDashboardIcon,
  Settings2Icon,
  ChartColumnIcon,
  UsersRoundIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';

/**
 * Get avatar config with translations
 *
 * NOTICE: used in client components only
 *
 * docs:
 * https://mksaas.com/docs/config/avatar
 *
 * @returns The avatar config with translated titles
 */
export function useAvatarLinks(role?: string | null): MenuItem[] {
  const t = useTranslations('Marketing.avatar');
  const adminT = useTranslations('Dashboard.admin');

  return [
    {
      title: t('dashboard'),
      href: Routes.Dashboard,
      icon: <LayoutDashboardIcon className="size-4 shrink-0" />,
    },
    ...(role === 'admin'
      ? [
          {
            title: '经营看板',
            icon: <ChartColumnIcon className="size-4 shrink-0" />,
            href: Routes.AdminAnalytics,
            external: false,
          },
          {
            title: adminT('users.title'),
            href: Routes.AdminUsers,
            icon: <UsersRoundIcon className="size-4 shrink-0" />,
          },
        ]
      : []),
    {
      title: t('billing'),
      href: Routes.SettingsBilling,
      icon: <CreditCardIcon className="size-4 shrink-0" />,
    },
    {
      title: t('settings'),
      href: Routes.SettingsProfile,
      icon: <Settings2Icon className="size-4 shrink-0" />,
    },
  ];
}
