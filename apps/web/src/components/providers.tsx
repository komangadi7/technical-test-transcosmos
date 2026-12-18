'use client';

import { QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';
import { initAnalytics } from '@/lib/analytics';
import { createQueryClient } from '@/lib/query-client';

/** Provider global: TanStack Query + inisialisasi event tracking (flush saat halaman ditinggalkan). */
export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(createQueryClient);

  useEffect(() => initAnalytics(), []);

  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}
