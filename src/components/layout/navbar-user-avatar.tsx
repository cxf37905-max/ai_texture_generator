'use client';

import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import type { User } from 'better-auth';

interface NavbarUserAvatarProps {
  user: User;
  className?: string;
}

export function NavbarUserAvatar({ user, className }: NavbarUserAvatarProps) {
  const name = user.name.trim() || user.email;
  const [initial] = name;
  const image = user.image || undefined;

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
