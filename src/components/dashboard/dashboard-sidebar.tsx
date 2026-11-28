'use client';

import { SidebarMain } from '@/components/dashboard/sidebar-main';
import { SidebarUser } from '@/components/dashboard/sidebar-user';
import { BrandWordmark } from '@/components/layout/brand-wordmark';
import { Logo } from '@/components/layout/logo';
import { NavbarPageLink } from '@/components/layout/navbar-page-link';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from '@/components/ui/sidebar';
import { useSidebarLinks } from '@/config/sidebar-config';
import type { SessionUser } from '@/lib/auth-types';
import { Routes } from '@/routes';
import { useTranslations } from 'next-intl';
import type * as React from 'react';
import { UpgradeCard } from './upgrade-card';

type DashboardSidebarProps = React.ComponentProps<typeof Sidebar> & {
  user: SessionUser;
};

/**
 * Dashboard sidebar
 */
export function DashboardSidebar({ user, ...props }: DashboardSidebarProps) {
  const t = useTranslations();
  const { state } = useSidebar();

  const sidebarLinks = useSidebarLinks();
  const filteredSidebarLinks = sidebarLinks.filter((link) => {
    if (link.authorizeOnly) {
      return link.authorizeOnly.includes(user.role || '');
    }
    return true;
  });

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton asChild size="lg" className="p-1.5">
              <NavbarPageLink
                href={Routes.Root}
                aria-label={t('Metadata.name')}
              >
                <Logo className="size-8 shrink-0" />
                <span className="group-data-[collapsible=icon]:hidden">
                  <BrandWordmark name={t('Metadata.name')} />
                </span>
              </NavbarPageLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarMain items={filteredSidebarLinks} />
      </SidebarContent>

      <SidebarFooter className="flex flex-col gap-4">
        {/* show upgrade card if user is not a member, and sidebar is not collapsed */}
        {state !== 'collapsed' && <UpgradeCard userId={user.id} />}

        {/* show user profile if user is logged in */}
        <SidebarUser user={user} />
      </SidebarFooter>
    </Sidebar>
  );
}
