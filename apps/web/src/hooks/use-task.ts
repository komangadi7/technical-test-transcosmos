'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import { trackEvent } from '@/lib/analytics';
import type { Task, TaskInput } from '@/types/api';
import { cleanTaskInput } from './use-tasks';

export const taskQueryKey = (id: string) => ['task', id] as const;

export function useTask(id: string) {
  return useQuery<Task>({
    queryKey: taskQueryKey(id),
    queryFn: async () => (await api.get<{ data: Task }>(`/tasks/${id}`)).data,
    enabled: Boolean(id),
    retry: (failureCount, error) => {
      if (error instanceof ApiError && error.status === 404) return false;
      return failureCount < 1;
    },
  });
}

/**
 * Update task. Emit `task.updated`, dan `task.status_changed` bila status berubah
 * (dibandingkan dengan data task di cache sebelum invalidasi).
 */
export function useUpdateTask(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: TaskInput) => api.patch<{ data: Task }>(`/tasks/${id}`, cleanTaskInput(input)),
    onSuccess: (res, input) => {
      const previous = queryClient.getQueryData<Task>(taskQueryKey(id));
      const updated = res.data;

      if (previous && previous.status !== updated.status) {
        trackEvent('task.status_changed', {
          taskId: id,
          from: previous.status,
          to: updated.status,
        });
      }
      trackEvent('task.updated', {
        taskId: id,
        fields: Object.keys(input).filter((key) => input[key as keyof TaskInput] !== undefined),
      });

      queryClient.setQueryData(taskQueryKey(id), updated);
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
      void queryClient.invalidateQueries({ queryKey: ['task', id] });
    },
  });
}
