'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { trackEvent } from '@/lib/analytics';
import type { Comment } from '@/types/api';

export const commentsQueryKey = (taskId: string) => ['comments', taskId] as const;

/** Invalidasi daftar komentar, detail task (commentCount), dan list task. */
const invalidateTaskRelated = (
  queryClient: ReturnType<typeof useQueryClient>,
  taskId: string,
): void => {
  void queryClient.invalidateQueries({ queryKey: commentsQueryKey(taskId) });
  void queryClient.invalidateQueries({ queryKey: ['task', taskId] });
  void queryClient.invalidateQueries({ queryKey: ['tasks'] });
};

export function useComments(taskId: string) {
  return useQuery<Comment[]>({
    queryKey: commentsQueryKey(taskId),
    queryFn: async () => (await api.get<{ data: Comment[] }>(`/tasks/${taskId}/comments`)).data,
    enabled: Boolean(taskId),
  });
}

export function useCreateComment(taskId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: string) => api.post<{ data: Comment }>(`/tasks/${taskId}/comments`, { body }),
    onSuccess: (res) => {
      trackEvent('comment.created', { taskId, commentId: res.data.id });
      invalidateTaskRelated(queryClient, taskId);
    },
  });
}

export function useUpdateComment(taskId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ commentId, body }: { commentId: string; body: string }) =>
      api.patch<{ data: Comment }>(`/comments/${commentId}`, { body }),
    onSuccess: () => invalidateTaskRelated(queryClient, taskId),
  });
}

export function useDeleteComment(taskId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (commentId: string) => api.delete<{ data: { id: string } }>(`/comments/${commentId}`),
    onSuccess: (_res, commentId) => {
      trackEvent('comment.deleted', { taskId, commentId });
      invalidateTaskRelated(queryClient, taskId);
    },
  });
}
