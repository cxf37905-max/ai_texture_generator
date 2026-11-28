'use client';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { authClient } from '@/lib/auth-client';
import type { User } from 'better-auth';

interface NavbarUserAvatarProps {
  user: User;
  className?: string;
}

function getGoogleAvatar(image: User['image']) {
  if (!image) return undefined;

  const loginMethod = authClient.getLastUsedLoginMethod();
  if (loginMethod === 'google') return image;
  if (loginMethod || !URL.canParse(image)) return undefined;

  // 旧登录会话可能没有记录登录方式，已有的 Google 头像可以继续显示。
  const { hostname, protocol } = new URL(image);
  if (protocol === 'https:' && hostname.endsWith('.googleusercontent.com')) {
    return image;
  }
}

export function NavbarUserAvatar({ user, className }: NavbarUserAvatarProps) {
  const name = user.name.trim() || user.email;
  const [initial] = name;
  const image = getGoogleAvatar(user.image);

  return (
    <Avatar className={className}>
      <span className="sr-only">{name}</span>
      {image && <AvatarImage src={image} alt="" referrerPolicy="no-referrer" />}
      <AvatarFallback
        aria-hidden="true"
        className="bg-accent font-semibold text-accent-foreground"
      >
        {initial?.toUpperCase()}
      </AvatarFallback>
    </Avatar>
  );
}
