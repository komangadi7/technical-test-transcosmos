'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { EventQueryParams, EventRecord, EventStats, Paginated } from '@/types/api';

const toQuery = (query: EventQueryParams) => ({
  eventName: query.eventName,
  userId: query.userId,
  from: query.from,
  to: query.to,
  page: query.page,
  limit: query.limit,
});

/** Review event (ADMIN). `enabled` dipakai agar non-ADMIN tidak memicu 403. */
export function useEvents(query: EventQueryParams, options: { enabled?: boolean } = {}) {
  return useQuery<Paginated<EventRecord>>({
    queryKey: ['events', toQuery(query)],
    queryFn: () => api.get<Paginated<EventRecord>>('/events', toQuery(query)),
    placeholderData: keepPreviousData,
    enabled: options.enabled ?? true,
  });
}

export function useEventStats(
  query: Omit<EventQueryParams, 'page' | 'limit'>,
  options: { enabled?: boolean } = {},
) {
  return useQuery<EventStats>({
    queryKey: ['events', 'stats', toQuery(query)],
    queryFn: async () => (await api.get<{ data: EventStats }>('/events/stats', toQuery(query))).data,
    enabled: options.enabled ?? true,
  });
}
