import Link from 'next/link';
import { TaskPriorityBadge, TaskStatusBadge } from '@/components/tasks/task-status-badge';
import { formatDate, isOverdue } from '@/lib/utils';
import type { Task } from '@/types/api';

/** Kartu task untuk layar kecil. */
export function TaskCard({ task }: { task: Task }) {
  const overdue = isOverdue(task.dueDate, task.status);

  return (
    <Link
      href={`/tasks/${task.id}`}
      className="block rounded-lg border border-slate-200 bg-white p-4 shadow-sm transition-colors hover:border-slate-300"
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-sm font-semibold text-slate-900">{task.title}</h3>
        <TaskStatusBadge status={task.status} />
      </div>

      {task.description ? (
        <p className="mt-2 line-clamp-2 text-xs text-slate-500">{task.description}</p>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <TaskPriorityBadge priority={task.priority} />
        <span>Assignee: {task.assignee?.name ?? 'Belum di-assign'}</span>
        <span className={overdue ? 'font-medium text-red-600' : undefined}>
          Due: {formatDate(task.dueDate)}
          {overdue ? ' (terlambat)' : ''}
        </span>
        <span>Komentar: {task.commentCount}</span>
      </div>
    </Link>
  );
}
