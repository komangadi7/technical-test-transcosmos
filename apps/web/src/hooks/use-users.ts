'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { UserSummary } from '@/types/api';

/** User aktif untuk dropdown assignee (endpoint `/users?assignable=true`). */
export function useAssignableUsers() {
  return useQuery<UserSummary[]>({
    queryKey: ['users', 'assignable'],
    queryFn: async () => (await api.get<{ data: UserSummary[] }>('/users', { assignable: 'true' })).data,
    staleTime: 5 * 60_000,
  });
}
