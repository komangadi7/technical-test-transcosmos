'use client';

import { Priority, TaskStatus } from '@task-platform/shared';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { trackEvent } from '@/lib/analytics';
import { humanizeEnum } from '@/lib/utils';
import type { TaskSortField, UserSummary } from '@/types/api';

export const SEARCH_DEBOUNCE_MS = 400;

export interface TaskFilterValue {
  search: string;
  status: TaskStatus | '';
  priority: Priority | '';
  assigneeId: string;
  sortBy: TaskSortField;
  sortOrder: 'asc' | 'desc';
}

export const DEFAULT_TASK_FILTERS: TaskFilterValue = {
  search: '',
  status: '',
  priority: '',
  assigneeId: '',
  sortBy: 'createdAt',
  sortOrder: 'desc',
};

const SORT_OPTIONS: { value: string; label: string; sortBy: TaskSortField; sortOrder: 'asc' | 'desc' }[] = [
  { value: 'createdAt:desc', label: 'Terbaru', sortBy: 'createdAt', sortOrder: 'desc' },
  { value: 'createdAt:asc', label: 'Terlama', sortBy: 'createdAt', sortOrder: 'asc' },
  { value: 'dueDate:asc', label: 'Due date terdekat', sortBy: 'dueDate', sortOrder: 'asc' },
  { value: 'priority:desc', label: 'Prioritas tertinggi', sortBy: 'priority', sortOrder: 'desc' },
  { value: 'status:asc', label: 'Status (urutan workflow)', sortBy: 'status', sortOrder: 'asc' },
  { value: 'title:asc', label: 'Judul A-Z', sortBy: 'title', sortOrder: 'asc' },
];

export interface TaskFiltersProps {
  value: TaskFilterValue;
  onChange: (next: TaskFilterValue) => void;
  users: UserSummary[];
}

/**
 * Filter list task: pencarian (debounce 400ms → emit `task.searched`),
 * status, prioritas, assignee, dan sort.
 */
export function TaskFilters({ value, onChange, users }: TaskFiltersProps) {
  const [search, setSearch] = useState(value.search);
  const valueRef = useRef(value);

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  // Sinkronkan input saat filter direset dari luar komponen.
  useEffect(() => {
    setSearch(value.search);
  }, [value.search]);

  useEffect(() => {
    if (search === valueRef.current.search) return;
    const timer = setTimeout(() => {
      onChange({ ...valueRef.current, search });
      if (search.trim().length > 0) {
        trackEvent('task.searched', {
          query: search.trim(),
          status: valueRef.current.status || undefined,
          priority: valueRef.current.priority || undefined,
        });
      }
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [search, onChange]);

  const hasActiveFilter = Boolean(value.search || value.status || value.priority || value.assigneeId);
  const sortValue = `${value.sortBy}:${value.sortOrder}`;

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Input
          label="Cari task"
          name="search"
          type="search"
          placeholder="Cari judul atau deskripsi…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />

        <Select
          label="Status"
          name="status"
          value={value.status}
          onChange={(event) => onChange({ ...value, status: event.target.value as TaskStatus | '' })}
        >
          <option value="">Semua status</option>
          {Object.values(TaskStatus).map((status) => (
            <option key={status} value={status}>
              {humanizeEnum(status)}
            </option>
          ))}
        </Select>

        <Select
          label="Prioritas"
          name="priority"
          value={value.priority}
          onChange={(event) => onChange({ ...value, priority: event.target.value as Priority | '' })}
        >
          <option value="">Semua prioritas</option>
          {Object.values(Priority).map((priority) => (
            <option key={priority} value={priority}>
              {humanizeEnum(priority)}
            </option>
          ))}
        </Select>

        <Select
          label="Assignee"
          name="assigneeId"
          value={value.assigneeId}
          onChange={(event) => onChange({ ...value, assigneeId: event.target.value })}
        >
          <option value="">Semua assignee</option>
          <option value="unassigned">Belum di-assign</option>
          {users.map((user) => (
            <option key={user.id} value={user.id}>
              {user.name}
            </option>
          ))}
        </Select>

        <Select
          label="Urutkan"
          name="sort"
          value={sortValue}
          onChange={(event) => {
            const option = SORT_OPTIONS.find((item) => item.value === event.target.value);
            if (option) onChange({ ...value, sortBy: option.sortBy, sortOrder: option.sortOrder });
          }}
        >
          {SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      </div>

      {hasActiveFilter ? (
        <div className="flex justify-end">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch('');
              onChange(DEFAULT_TASK_FILTERS);
            }}
          >
            Reset filter
          </Button>
        </div>
      ) : null}
    </div>
  );
}
