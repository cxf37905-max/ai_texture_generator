'use client';

import { Button } from '@/components/ui/button';
import { useTextureTaskSummary } from '@/hooks/use-texture-task-summary';
import { LocaleLink } from '@/i18n/navigation';
import { Routes } from '@/routes';
import { Layers3 } from 'lucide-react';
import { toast } from 'sonner';
import './my-textures-button.css';

export function MyTexturesButton({ userId }: { userId: string }) {
  const { count, hasUnread, markViewed, error } = useTextureTaskSummary(userId);
  const status = count ? `${count} generating` : hasUnread ? 'New results' : '';
  return (
    <Button
      asChild
      variant="outline"
      size="sm"
      className="relative h-8 gap-2 px-2 sm:px-3"
    >
      <LocaleLink
        href={Routes.Dashboard}
        data-my-textures-link
        aria-label={`My Textures${status ? `, ${status}` : ''}`}
        title={
          error
            ? 'My Textures. Task status is temporarily unavailable.'
            : 'My Textures'
        }
        onClick={() => {
          void markViewed().catch(() =>
            toast.error('Unable to save your viewed status on this device.')
          );
        }}
      >
        <Layers3 className="size-4" aria-hidden="true" />
        <span className="hidden sm:inline">My Textures</span>
        <span className="sr-only" aria-live="polite">
          {status}
        </span>
        {count > 0 ? (
          <span
            data-texture-pending-count
            className="texture-pending-count"
            aria-hidden="true"
          >
            {count}
          </span>
        ) : hasUnread ? (
          <span
            data-texture-unread
            className="texture-unread-dot"
            aria-hidden="true"
          />
        ) : null}
      </LocaleLink>
    </Button>
  );
}
