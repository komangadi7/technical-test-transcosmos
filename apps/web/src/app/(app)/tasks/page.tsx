'use client';

import { Role } from '@task-platform/shared';
import { useCallback, useEffect, useState } from 'react';
import { TaskCard } from '@/components/tasks/task-card';
import { DEFAULT_TASK_FILTERS, TaskFilters, type TaskFilterValue } from '@/components/tasks/task-filters';
import { TaskForm } from '@/components/tasks/task-form';
import { TaskPagination } from '@/components/tasks/task-pagination';
import { TaskTable } from '@/components/tasks/task-table';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { useMe } from '@/hooks/use-auth';
import { usePageView } from '@/hooks/use-page-view';
import { useCreateTask, useDeleteTask, useTasks } from '@/hooks/use-tasks';
import { useAssignableUsers } from '@/hooks/use-users';
import { toErrorMessage } from '@/lib/api';
import { trackEvent } from '@/lib/analytics';
import type { Task, TaskInput } from '@/types/api';

const PAGE_SIZE = 10;

export default function TasksPage() {
  usePageView('tasks');
  const { data: user } = useMe();
  const [filters, setFilters] = useState<TaskFilterValue>(DEFAULT_TASK_FILTERS);
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [taskToDelete, setTaskToDelete] = useState<Task | null>(null);

  const usersQuery = useAssignableUsers();
  const tasksQuery = useTasks({ ...filters, page, limit: PAGE_SIZE });
  const createTask = useCreateTask();
  const deleteTask = useDeleteTask();

  const tasks = tasksQuery.data?.data ?? [];
  const meta = tasksQuery.data?.meta;
  const canDelete = user?.role === Role.ADMIN || user?.role === Role.MANAGER;

  const handleFilterChange = useCallback((next: TaskFilterValue) => {
    setFilters(next);
    setPage(1);
  }, []);

  // Emit `task.list_viewed` saat data list selesai dimuat / filter berubah.
  const listTotal = tasksQuery.data?.meta.total;
  useEffect(() => {
    if (listTotal === undefined) return;
    trackEvent('task.list_viewed', {
      page,
      limit: PAGE_SIZE,
      total: listTotal,
      search: filters.search || undefined,
      status: filters.status || undefined,
      priority: filters.priority || undefined,
      assigneeId: filters.assigneeId || undefined,
    });
  }, [listTotal, page, filters.search, filters.status, filters.priority, filters.assigneeId]);

  const handleCreate = (input: TaskInput): void => {
    createTask.mutate(input, {
      onSuccess: () => {
        setCreateOpen(false);
        setPage(1);
      },
    });
  };

  const handleConfirmDelete = (): void => {
    if (!taskToDelete) return;
    deleteTask.mutate(taskToDelete.id, { onSuccess: () => setTaskToDelete(null) });
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Tasks</h1>
          <p className="text-sm text-slate-500">Cari, filter, dan kelola task tim.</p>
        </div>
        <Button onClick={() => setCreateOpen(true)}>+ Buat task</Button>
      </div>

      <TaskFilters value={filters} onChange={handleFilterChange} users={usersQuery.data ?? []} />

      {tasksQuery.isError ? (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          Gagal memuat task.{' '}
          <button type="button" className="font-medium underline" onClick={() => void tasksQuery.refetch()}>
            Coba lagi
          </button>
        </div>
      ) : null}

      {tasksQuery.isPending ? (
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          Memuat task…
        </div>
      ) : (
        <>
          <div className="hidden md:block">
            <TaskTable
              tasks={tasks}
              canDelete={canDelete}
              onDelete={setTaskToDelete}
              deletingId={deleteTask.isPending ? deleteTask.variables : null}
            />
          </div>
          <div className="flex flex-col gap-3 md:hidden">
            {tasks.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                Tidak ada task yang cocok dengan filter.
              </div>
            ) : (
              tasks.map((task) => <TaskCard key={task.id} task={task} />)
            )}
          </div>
          {meta ? <TaskPagination meta={meta} onPageChange={setPage} isFetching={tasksQuery.isFetching} /> : null}
        </>
      )}

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} title="Buat task baru">
        {createTask.error ? (
          <div role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {toErrorMessage(createTask.error, 'Gagal membuat task.')}
          </div>
        ) : null}
        <TaskForm
          users={usersQuery.data ?? []}
          submitLabel="Buat task"
          isSubmitting={createTask.isPending}
          onSubmit={handleCreate}
          onCancel={() => setCreateOpen(false)}
        />
      </Dialog>

      <Dialog open={taskToDelete !== null} onClose={() => setTaskToDelete(null)} title="Hapus task?">
        <p className="text-sm text-slate-600">
          Task <span className="font-semibold text-slate-900">{taskToDelete?.title}</span> akan di-soft delete
          (ditandai <code>deletedAt</code>, tetap tersimpan untuk audit).
        </p>
        {deleteTask.error ? (
          <p role="alert" className="mt-3 text-sm text-red-600">
            {toErrorMessage(deleteTask.error, 'Gagal menghapus task.')}
          </p>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setTaskToDelete(null)}>
            Batal
          </Button>
          <Button variant="danger" isLoading={deleteTask.isPending} onClick={handleConfirmDelete}>
            Hapus
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
