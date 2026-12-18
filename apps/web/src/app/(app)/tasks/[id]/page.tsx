'use client';

import { Role, TaskStatus } from '@task-platform/shared';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { CommentForm } from '@/components/comments/comment-form';
import { CommentList } from '@/components/comments/comment-list';
import { TaskForm } from '@/components/tasks/task-form';
import { TaskPriorityBadge, TaskStatusBadge } from '@/components/tasks/task-status-badge';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Select } from '@/components/ui/select';
import { useMe } from '@/hooks/use-auth';
import { useComments, useCreateComment, useDeleteComment, useUpdateComment } from '@/hooks/use-comments';
import { usePageView } from '@/hooks/use-page-view';
import { useTask, useUpdateTask } from '@/hooks/use-task';
import { useDeleteTask } from '@/hooks/use-tasks';
import { useAssignableUsers } from '@/hooks/use-users';
import { toErrorMessage } from '@/lib/api';
import { formatDate, formatDateTime, humanizeEnum, initials, isOverdue } from '@/lib/utils';
import type { TaskInput } from '@/types/api';

export default function TaskDetailPage() {
  const params = useParams<{ id: string }>();
  const taskId = params.id;
  const router = useRouter();

  usePageView('task_detail');
  const { data: user } = useMe();
  const taskQuery = useTask(taskId);
  const commentsQuery = useComments(taskId);
  const usersQuery = useAssignableUsers();
  const updateTask = useUpdateTask(taskId);
  const deleteTask = useDeleteTask();
  const createComment = useCreateComment(taskId);
  const updateComment = useUpdateComment(taskId);
  const deleteComment = useDeleteComment(taskId);

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const task = taskQuery.data;
  const isElevated = user?.role === Role.ADMIN || user?.role === Role.MANAGER;
  const canEdit = Boolean(
    user && task && (isElevated || task.createdById === user.id || task.assigneeId === user.id),
  );

  if (taskQuery.isPending) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Memuat task…
      </div>
    );
  }

  if (taskQuery.isError || !task) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-8 text-center">
        <h1 className="text-lg font-semibold text-slate-900">Task tidak ditemukan</h1>
        <p className="mt-1 text-sm text-slate-500">
          {toErrorMessage(taskQuery.error, 'Task mungkin sudah dihapus.')}
        </p>
        <Link href="/tasks" className="mt-4 inline-block">
          <Button variant="secondary">Kembali ke daftar task</Button>
        </Link>
      </div>
    );
  }

  const overdue = isOverdue(task.dueDate, task.status);

  const handleEditSubmit = (input: TaskInput): void => {
    updateTask.mutate(input, { onSuccess: () => setEditOpen(false) });
  };

  const handleStatusChange = (status: TaskStatus): void => {
    if (status === task.status) return;
    updateTask.mutate({ status });
  };

  const handleDelete = (): void => {
    deleteTask.mutate(taskId, { onSuccess: () => router.push('/tasks') });
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href="/tasks" className="text-xs font-medium text-slate-500 hover:text-slate-900 hover:underline">
          ← Kembali ke daftar task
        </Link>
      </div>

      {updateTask.error ? (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {toErrorMessage(updateTask.error, 'Gagal memperbarui task.')}
        </div>
      ) : null}

      <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <TaskStatusBadge status={task.status} />
              <TaskPriorityBadge priority={task.priority} />
              {overdue ? <span className="text-xs font-medium text-red-600">Terlambat</span> : null}
            </div>
            <h1 className="mt-2 text-xl font-bold text-slate-900">{task.title}</h1>
            <p className="mt-2 whitespace-pre-line text-sm text-slate-600">
              {task.description ?? 'Tidak ada deskripsi.'}
            </p>
          </div>

          <div className="flex shrink-0 gap-2">
            {canEdit ? (
              <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
                Edit
              </Button>
            ) : null}
            {isElevated ? (
              <Button variant="danger" size="sm" onClick={() => setDeleteOpen(true)}>
                Hapus
              </Button>
            ) : null}
          </div>
        </div>

        <div className="mt-5 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Assignee</p>
            <p className="mt-1 flex items-center gap-2 text-sm text-slate-800">
              {task.assignee ? (
                <>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-[10px] font-semibold text-slate-700">
                    {initials(task.assignee.name)}
                  </span>
                  {task.assignee.name}
                </>
              ) : (
                'Belum di-assign'
              )}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Dibuat oleh</p>
            <p className="mt-1 text-sm text-slate-800">{task.createdBy.name}</p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Due date</p>
            <p className={overdue ? 'mt-1 text-sm font-medium text-red-600' : 'mt-1 text-sm text-slate-800'}>
              {formatDate(task.dueDate)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Update terakhir</p>
            <p className="mt-1 text-sm text-slate-800">{formatDateTime(task.updatedAt)}</p>
          </div>
        </div>

        {canEdit ? (
          <div className="mt-4 max-w-xs">
            <Select
              label="Ubah status cepat"
              name="quickStatus"
              value={task.status}
              disabled={updateTask.isPending}
              onChange={(event) => handleStatusChange(event.target.value as TaskStatus)}
            >
              {Object.values(TaskStatus).map((status) => (
                <option key={status} value={status}>
                  {humanizeEnum(status)}
                </option>
              ))}
            </Select>
          </div>
        ) : null}
      </div>

      <section className="flex flex-col gap-4">
        <h2 className="text-sm font-semibold text-slate-900">Komentar ({task.commentCount})</h2>
        {commentsQuery.isPending ? (
          <p className="text-sm text-slate-500">Memuat komentar…</p>
        ) : (
          <CommentList
            comments={commentsQuery.data ?? []}
            currentUser={user ?? null}
            onEdit={(commentId, body) => updateComment.mutate({ commentId, body })}
            onDelete={(commentId) => deleteComment.mutate(commentId)}
            isBusy={updateComment.isPending || deleteComment.isPending}
          />
        )}
        <CommentForm
          onSubmit={(body) => createComment.mutate(body)}
          isSubmitting={createComment.isPending}
        />
      </section>

      <Dialog open={editOpen} onClose={() => setEditOpen(false)} title="Edit task">
        <TaskForm
          initial={{
            title: task.title,
            description: task.description,
            status: task.status,
            priority: task.priority,
            dueDate: task.dueDate,
            assigneeId: task.assigneeId,
          }}
          users={usersQuery.data ?? []}
          submitLabel="Simpan perubahan"
          isSubmitting={updateTask.isPending}
          onSubmit={handleEditSubmit}
          onCancel={() => setEditOpen(false)}
        />
      </Dialog>

      <Dialog open={deleteOpen} onClose={() => setDeleteOpen(false)} title="Hapus task?">
        <p className="text-sm text-slate-600">
          Task ini akan di-soft delete dan tidak muncul lagi di daftar.
        </p>
        {deleteTask.error ? (
          <p role="alert" className="mt-3 text-sm text-red-600">
            {toErrorMessage(deleteTask.error, 'Gagal menghapus task.')}
          </p>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleteOpen(false)}>
            Batal
          </Button>
          <Button variant="danger" isLoading={deleteTask.isPending} onClick={handleDelete}>
            Hapus
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
