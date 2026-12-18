'use client';

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type QueryValue } from '@/lib/api';
import { trackEvent } from '@/lib/analytics';
import type { Paginated, Task, TaskInput, TaskQueryParams } from '@/types/api';

/** Bentuk query string dari filter (nilai kosong dibuang oleh buildQuery). */
export const toTaskQuery = (filters: TaskQueryParams): Record<string, QueryValue> => ({
  page: filters.page,
  limit: filters.limit,
  search: filters.search,
  status: filters.status,
  priority: filters.priority,
  assigneeId: filters.assigneeId,
  sortBy: filters.sortBy,
  sortOrder: filters.sortOrder,
});

export const tasksQueryKey = (filters: TaskQueryParams) => ['tasks', toTaskQuery(filters)] as const;

/**
 * Rapikan payload task sebelum dikirim:
 * - string kosong pada field opsional → null (mengosongkan nilai di server)
 * - field undefined tidak dikirim (PATCH parsial)
 */
export const cleanTaskInput = (input: TaskInput): TaskInput => ({
  ...(input.title !== undefined ? { title: input.title.trim() } : {}),
  ...(input.description !== undefined ? { description: input.description ? input.description.trim() : null } : {}),
  ...(input.status !== undefined ? { status: input.status } : {}),
  ...(input.priority !== undefined ? { priority: input.priority } : {}),
  ...(input.dueDate !== undefined ? { dueDate: input.dueDate ? input.dueDate : null } : {}),
  ...(input.assigneeId !== undefined ? { assigneeId: input.assigneeId ? input.assigneeId : null } : {}),
});

export function useTasks(filters: TaskQueryParams) {
  return useQuery<Paginated<Task>>({
    queryKey: tasksQueryKey(filters),
    queryFn: () => api.get<Paginated<Task>>('/tasks', toTaskQuery(filters)),
    placeholderData: keepPreviousData,
  });
}

export function useCreateTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: TaskInput) => api.post<{ data: Task }>('/tasks', cleanTaskInput(input)),
    onSuccess: (res) => {
      trackEvent('task.created', {
        taskId: res.data.id,
        status: res.data.status,
        priority: res.data.priority,
      });
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });
}

export function useDeleteTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (taskId: string) => api.delete<{ data: { id: string; deletedAt: string } }>(`/tasks/${taskId}`),
    onSuccess: (_res, taskId) => {
      trackEvent('task.deleted', { taskId });
      void queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });
}
