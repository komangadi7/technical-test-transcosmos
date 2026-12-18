'use client';

import { useEffect, useRef } from 'react';
import { trackEvent } from '@/lib/analytics';

/**
 * Emit `page.viewed` sekali saat halaman dibuka.
 * Ref guard mencegah event ganda akibat double-invoke effect di React StrictMode (dev).
 */
export function usePageView(page: string, properties: Record<string, unknown> = {}): void {
  const tracked = useRef(false);

  useEffect(() => {
    if (tracked.current) return;
    tracked.current = true;
    trackEvent('page.viewed', { page, ...properties });
    // Sengaja hanya bergantung pada `page`: properti dianggap konteks saat halaman dibuka.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);
}
