import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { User } from 'better-auth';

vi.stubGlobal('React', React);
vi.mock('@/components/ui/avatar', () => ({
  Avatar: ({ children }: { children: React.ReactNode }) =>
    React.createElement('div', null, children),
  AvatarFallback: ({ children }: { children: React.ReactNode }) =>
    React.createElement('span', { 'data-avatar-fallback': true }, children),
  AvatarImage: (props: React.ImgHTMLAttributes<HTMLImageElement>) =>
    React.createElement('img', props),
}));

import { NavbarUserAvatar } from '@/components/layout/navbar-user-avatar';

const user = (image: string | null, name = 'Alice'): User => ({
  id: 'avatar-test',
  name,
  email: 'alice@example.com',
  image,
  emailVerified: true,
  createdAt: new Date(),
  updatedAt: new Date(),
});

describe('导航栏尊重用户已保存的头像', () => {
  it('自行上传的头像不受登录方式限制', () => {
    const image = 'https://assets.example.com/avatars/uploaded.webp';
    const html = renderToStaticMarkup(
      React.createElement(NavbarUserAvatar, { user: user(image) })
    );
    expect(html).toContain(`src="${image}"`);
  });

  it('未自行上传时仍显示账号中保存的 Google 头像', () => {
    const image = 'https://lh3.googleusercontent.com/example';
    const html = renderToStaticMarkup(
      React.createElement(NavbarUserAvatar, { user: user(image) })
    );
    expect(html).toContain(`src="${image}"`);
  });

  it('没有头像时显示姓名首字母', () => {
    const html = renderToStaticMarkup(
      React.createElement(NavbarUserAvatar, { user: user(null) })
    );
    expect(html).not.toContain('<img');
    expect(html).toContain('data-avatar-fallback="true">A</span>');
  });

  it('姓名为空时使用邮箱首字母', () => {
    const html = renderToStaticMarkup(
      React.createElement(NavbarUserAvatar, { user: user('', '  ') })
    );
    expect(html).not.toContain('<img');
    expect(html).toContain('data-avatar-fallback="true">A</span>');
  });
});
