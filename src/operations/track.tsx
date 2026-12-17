'use client';
import { useEffect } from 'react';

import { beijingDay } from './calendar';
type Signal = 'visit' | 'offer' | 'checkout' | 'free';
export function track(kind: Signal, account = '') {
  try {
    if (
      process.env.NODE_ENV !== 'production' ||
      navigator.doNotTrack === '1' ||
      (navigator as Navigator & { globalPrivacyControl?: boolean })
        .globalPrivacyControl ||
      location.pathname.includes('/admin/')
    )
      return;
    let visitor = localStorage.getItem('ops-browser');
    if (!visitor) {
      visitor = crypto.randomUUID();
      localStorage.setItem('ops-browser', visitor);
    }
    const date = beijingDay();
    const key = 'ops-' + kind;
    const marker = date + '-' + (account ? 'member' : 'guest');
    const source = new URLSearchParams(location.search).get('utm_source');
    const ref = document.referrer ? new URL(document.referrer).hostname : '';
    const host =
      ref === location.hostname ||
      (['accounts.google.com', 'github.com'].includes(ref) &&
        location.pathname.startsWith('/auth'))
        ? ''
        : ref;
    if (
      (kind === 'visit' || kind === 'offer') &&
      localStorage.getItem(key) === marker
    )
      return;
    const page = location.pathname.split('/').filter(Boolean)[0] || 'home';
    const entry =
      kind === 'checkout' && document.querySelector('[role="dialog"]')
        ? 'dialog'
        : page;
    void fetch('/api/operations', {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitor, kind, host, source, entry }),
    })
      .then((r) => {
        if (r.ok && (kind === 'visit' || kind === 'offer'))
          localStorage.setItem(key, marker);
      })
      .catch(() => console.warn('访问统计未送达'));
  } catch {
    console.warn('浏览器不支持访问统计');
  }
}
export function useOfferTracking(open: boolean) {
  useEffect(() => {
    if (open) track('offer');
  }, [open]);
}
