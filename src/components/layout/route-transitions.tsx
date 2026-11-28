'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef } from 'react';

type Direction = 'forward' | 'back';

type NavigationWindow = Window & {
  navigation?: EventTarget & { currentEntry: { index: number } | null };
};

type TraversalEvent = Event & {
  navigationType: string;
  destination: { index: number; url: string; sameDocument: boolean };
};

interface SlideIntent {
  pathname: string;
  direction: Direction;
  scrollToTop?: boolean;
}

export function isRouteTransitionUrl(destination: string, current: string) {
  const from = new URL(current);
  const to = new URL(destination, from);
  return (
    (to.protocol === 'https:' || to.protocol === 'http:') &&
    to.origin === from.origin &&
    to.pathname !== from.pathname
  );
}

export function historyTransitionDirection(previous: number, next: number) {
  return next < previous ? 'back' : 'forward';
}

export function scrollTransitionDirection(
  scrollTop: number,
  documentHeight: number,
  viewportHeight: number
): Direction {
  const scrollRange = Math.max(0, documentHeight - viewportHeight);
  return scrollRange > 0 && scrollTop > scrollRange / 2 ? 'back' : 'forward';
}

export function RouteTransitions() {
  const pathname = usePathname();
  const lastPath = useRef(pathname);
  const intent = useRef<SlideIntent | null>(null);
  const animation = useRef<Animation | null>(null);

  useLayoutEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    const slide = intent.current?.pathname === pathname ? intent.current : null;
    intent.current = null;
    animation.current?.cancel();

    // 等 Next.js 完成滚动和焦点处理，再让已到达的页面滑入。
    queueMicrotask(() => {
      if (lastPath.current !== pathname) return;
      if (slide?.scrollToTop)
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const page =
        document.querySelector('.route-transition-main, #nd-page') ??
        document.body;
      const offset = slide?.direction === 'back' ? '-100dvh' : '100dvh';
      animation.current =
        page.animate?.(
          [
            { transform: `translateY(${offset})` },
            { transform: 'translateY(0)' },
          ],
          { duration: 450, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
        ) ?? null;
    });
  }, [pathname]);

  useEffect(() => {
    const navigation = (window as NavigationWindow).navigation;

    function rememberClick(event: MouseEvent) {
      if (
        event.button !== 0 ||
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        !(event.target instanceof Element)
      )
        return;
      const link = event.target.closest<HTMLAnchorElement>('a[href]');
      if (
        !link ||
        (link.target && link.target !== '_self') ||
        link.hasAttribute('download') ||
        !isRouteTransitionUrl(link.href, window.location.href)
      )
        return;

      const scrollToTop = link.hasAttribute('data-route-home');
      intent.current = {
        pathname: new URL(link.href).pathname,
        direction: scrollToTop
          ? 'back'
          : scrollTransitionDirection(
              window.scrollY,
              document.documentElement.scrollHeight,
              window.innerHeight
            ),
        scrollToTop,
      };
    }

    function rememberTraversal(notification: Event) {
      const event = notification as TraversalEvent;
      const previous = navigation?.currentEntry?.index;
      if (
        event.navigationType !== 'traverse' ||
        previous === undefined ||
        !event.destination.sameDocument ||
        !isRouteTransitionUrl(event.destination.url, window.location.href)
      )
        return;
      intent.current = {
        pathname: new URL(event.destination.url).pathname,
        direction: historyTransitionDirection(
          previous,
          event.destination.index
        ),
      };
    }

    document.addEventListener('click', rememberClick, true);
    navigation?.addEventListener('navigate', rememberTraversal);
    return () => {
      document.removeEventListener('click', rememberClick, true);
      navigation?.removeEventListener('navigate', rememberTraversal);
      animation.current?.cancel();
    };
  }, []);

  return null;
}
