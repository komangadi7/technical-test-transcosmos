'use client';

import Link from 'next/link';
import { TaskPriorityBadge, TaskStatusBadge } from '@/components/tasks/task-status-badge';
import { Button } from '@/components/ui/button';
import { formatDate, isOverdue } from '@/lib/utils';
import type { Task } from '@/types/api';

export interface TaskTableProps {
  tasks: Task[];
  canDelete?: boolean;
  onDelete?: (task: Task) => void;
  deletingId?: string | null;
}

/** Tabel task untuk layar sedang/besar. */
export function TaskTable({ tasks, canDelete = false, onDelete, deletingId }: TaskTableProps) {
  if (tasks.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
        Tidak ada task yang cocok dengan filter.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
          <tr>
            <th scope="col" className="px-4 py-3">Judul</th>
            <th scope="col" className="px-4 py-3">Status</th>
            <th scope="col" className="px-4 py-3">Prioritas</th>
            <th scope="col" className="px-4 py-3">Assignee</th>
            <th scope="col" className="px-4 py-3">Due date</th>
            <th scope="col" className="px-4 py-3 text-right">Aksi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {tasks.map((task) => {
            const overdue = isOverdue(task.dueDate, task.status);
            return (
              <tr key={task.id} className="hover:bg-slate-50">
                <td className="max-w-xs px-4 py-3">
                  <Link href={`/tasks/${task.id}`} className="font-medium text-slate-900 hover:underline">
                    {task.title}
                  </Link>
                  <p className="mt-0.5 text-xs text-slate-500">{task.commentCount} komentar</p>
                </td>
                <td className="px-4 py-3">
                  <TaskStatusBadge status={task.status} />
                </td>
                <td className="px-4 py-3">
                  <TaskPriorityBadge priority={task.priority} />
                </td>
                <td className="px-4 py-3 text-slate-600">{task.assignee?.name ?? '—'}</td>
                <td className={overdue ? 'px-4 py-3 font-medium text-red-600' : 'px-4 py-3 text-slate-600'}>
                  {formatDate(task.dueDate)}
                  {overdue ? ' (terlambat)' : ''}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <Link
                      href={`/tasks/${task.id}`}
                      className="text-xs font-medium text-slate-600 hover:text-slate-900 hover:underline"
                    >
                      Detail
                    </Link>
                    {canDelete && onDelete ? (
                      <Button
                        variant="danger"
                        size="sm"
                        isLoading={deletingId === task.id}
                        onClick={() => onDelete(task)}
                      >
                        Hapus
                      </Button>
                    ) : null}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
