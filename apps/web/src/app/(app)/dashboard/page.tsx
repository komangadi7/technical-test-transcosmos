'use client';

import { Priority, TaskStatus } from '@task-platform/shared';
import Link from 'next/link';
import { useMemo } from 'react';
import { TaskStatusBadge } from '@/components/tasks/task-status-badge';
import { Button } from '@/components/ui/button';
import { useMe } from '@/hooks/use-auth';
import { usePageView } from '@/hooks/use-page-view';
import { useTasks } from '@/hooks/use-tasks';
import { formatDate, isOverdue } from '@/lib/utils';

const DASHBOARD_LIMIT = 100;

export default function DashboardPage() {
  usePageView('dashboard');
  const { data: user } = useMe();
  // Ringkasan dihitung dari maksimal 100 task terbaru (cukup untuk kebutuhan dashboard).
  const { data, isPending, isError, refetch } = useTasks({
    limit: DASHBOARD_LIMIT,
    sortBy: 'createdAt',
    sortOrder: 'desc',
  });

  const summary = useMemo(() => {
    const tasks = data?.data ?? [];
    const byStatus = Object.values(TaskStatus).reduce<Record<TaskStatus, number>>(
      (acc, status) => ({ ...acc, [status]: tasks.filter((task) => task.status === status).length }),
      { TODO: 0, IN_PROGRESS: 0, IN_REVIEW: 0, DONE: 0 },
    );
    return {
      total: data?.meta.total ?? 0,
      byStatus,
      overdue: tasks.filter((task) => isOverdue(task.dueDate, task.status)).length,
      urgent: tasks.filter((task) => task.priority === Priority.URGENT && task.status !== TaskStatus.DONE).length,
      mine: tasks.filter((task) => user != null && task.assigneeId === user.id),
      recent: tasks.slice(0, 5),
    };
  }, [data, user]);

  const stats = [
    { label: 'Total task', value: summary.total, hint: 'tidak termasuk yang dihapus' },
    { label: 'Sedang dikerjakan', value: summary.byStatus.IN_PROGRESS, hint: 'status In Progress' },
    { label: 'Perlu review', value: summary.byStatus.IN_REVIEW, hint: 'status In Review' },
    { label: 'Terlambat', value: summary.overdue, hint: 'lewat due date & belum selesai' },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-500">
            Halo{user ? `, ${user.name}` : ''} — ringkasan task tim (dari maks. {DASHBOARD_LIMIT} task terbaru).
          </p>
        </div>
        <Link href="/tasks">
          <Button>Kelola task</Button>
        </Link>
      </div>

      {isError ? (
        <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          Gagal memuat task.{' '}
          <button type="button" className="font-medium underline" onClick={() => void refetch()}>
            Coba lagi
          </button>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{stat.label}</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{isPending ? '…' : stat.value}</p>
            <p className="mt-1 text-xs text-slate-400">{stat.hint}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Task terbaru</h2>
            <Link href="/tasks" className="text-xs font-medium text-slate-600 hover:underline">
              Lihat semua
            </Link>
          </div>

          {isPending ? (
            <p className="text-sm text-slate-500">Memuat…</p>
          ) : summary.recent.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada task.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {summary.recent.map((task) => (
                <li key={task.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <Link
                      href={`/tasks/${task.id}`}
                      className="block truncate text-sm font-medium text-slate-900 hover:underline"
                    >
                      {task.title}
                    </Link>
                    <p className="text-xs text-slate-500">
                      Due {formatDate(task.dueDate)} · {task.assignee?.name ?? 'Belum di-assign'}
                    </p>
                  </div>
                  <TaskStatusBadge status={task.status} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">Distribusi status</h2>
          <ul className="flex flex-col gap-3">
            {Object.values(TaskStatus).map((status) => {
              const count = summary.byStatus[status];
              const percent = summary.total > 0 ? Math.round((count / summary.total) * 100) : 0;
              return (
                <li key={status}>
                  <div className="flex items-center justify-between text-xs">
                    <TaskStatusBadge status={status} />
                    <span className="font-semibold text-slate-900">
                      {count} ({percent}%)
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full rounded-full bg-slate-100">
                    <div className="h-1.5 rounded-full bg-slate-800" style={{ width: `${percent}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500">
            <p>
              Task untuk saya: <span className="font-semibold text-slate-900">{summary.mine.length}</span>
            </p>
            <p>
              Prioritas urgent terbuka: <span className="font-semibold text-slate-900">{summary.urgent}</span>
            </p>
          </div>
        </section>
      </div>

      {summary.mine.length > 0 ? (
        <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">Di-assign ke saya</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {summary.mine.map((task) => (
              <li
                key={task.id}
                className="flex items-center justify-between gap-3 rounded-md border border-slate-100 px-3 py-2"
              >
                <Link href={`/tasks/${task.id}`} className="min-w-0 truncate text-sm text-slate-800 hover:underline">
                  {task.title}
                </Link>
                <TaskStatusBadge status={task.status} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
