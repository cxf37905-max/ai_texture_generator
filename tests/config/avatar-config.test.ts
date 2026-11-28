import React from 'react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.stubGlobal('React', React);

import { useAvatarLinks } from '@/config/avatar-config';
import { Routes } from '@/routes';

describe('头像菜单的管理入口', () => {
  it('管理员可以从头像菜单打开用户管理', () => {
    const links = useAvatarLinks('admin');
    expect(links.map((link) => link.href)).toContain(Routes.AdminUsers);
    expect(links.some((link) => link.href === '/admin/orders')).toBe(false);
  });

  it.each([
    'user',
    undefined,
    null,
    '',
  ])('普通账号或未知权限 %s 不展示管理入口', (role) => {
    const links = useAvatarLinks(role);
    expect(links.some((link) => link.href?.startsWith('/admin/'))).toBe(false);
    expect(links.map((link) => link.href)).toContain(Routes.Dashboard);
    expect(links.map((link) => link.href)).toContain(Routes.SettingsBilling);
  });
});
