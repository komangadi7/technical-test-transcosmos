import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './api';

/**
 * Konfigurasi TanStack Query:
 * - error 4xx (401/403/404/400) tidak di-retry — tidak akan berubah dengan sendirinya
 * - error jaringan/5xx dicoba sekali lagi
 */
export const createQueryClient = (): QueryClient =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
          return failureCount < 1;
        },
      },
      mutations: {
        retry: 0,
      },
    },
  });
