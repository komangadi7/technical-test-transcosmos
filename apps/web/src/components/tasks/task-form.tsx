'use client';

import { Priority, TaskStatus } from '@task-platform/shared';
import { useState, type FormEvent } from 'react';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { fromDateInputValue, humanizeEnum, toDateInputValue } from '@/lib/utils';
import type { TaskInput, UserSummary } from '@/types/api';

/** Validasi client-side (server tetap memvalidasi ulang dengan class-validator). */
export const taskFormSchema = z.object({
  title: z.string().trim().min(3, 'Judul minimal 3 karakter').max(160, 'Judul maksimal 160 karakter'),
  description: z.string().trim().max(2000, 'Deskripsi maksimal 2000 karakter'),
  status: z.enum([TaskStatus.TODO, TaskStatus.IN_PROGRESS, TaskStatus.IN_REVIEW, TaskStatus.DONE]),
  priority: z.enum([Priority.LOW, Priority.MEDIUM, Priority.HIGH, Priority.URGENT]),
  dueDate: z.string(),
  assigneeId: z.string(),
});

export type TaskFormField = keyof z.infer<typeof taskFormSchema>;

export interface TaskFormInitial {
  title?: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: Priority;
  dueDate?: string | null;
  assigneeId?: string | null;
}

export interface TaskFormProps {
  initial?: TaskFormInitial;
  users: UserSummary[];
  submitLabel?: string;
  isSubmitting?: boolean;
  onSubmit: (input: TaskInput) => void;
  onCancel?: () => void;
}

/** Form create/edit task (dipakai di dialog pada halaman list & detail). */
export function TaskForm({
  initial,
  users,
  submitLabel = 'Simpan',
  isSubmitting = false,
  onSubmit,
  onCancel,
}: TaskFormProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [status, setStatus] = useState<TaskStatus>(initial?.status ?? TaskStatus.TODO);
  const [priority, setPriority] = useState<Priority>(initial?.priority ?? Priority.MEDIUM);
  const [dueDate, setDueDate] = useState(toDateInputValue(initial?.dueDate));
  const [assigneeId, setAssigneeId] = useState(initial?.assigneeId ?? '');
  const [errors, setErrors] = useState<Partial<Record<TaskFormField, string>>>({});

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();

    const parsed = taskFormSchema.safeParse({ title, description, status, priority, dueDate, assigneeId });
    if (!parsed.success) {
      const nextErrors: Partial<Record<TaskFormField, string>> = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (typeof field === 'string' && !nextErrors[field as TaskFormField]) {
          nextErrors[field as TaskFormField] = issue.message;
        }
      }
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    onSubmit({
      title: parsed.data.title,
      description: parsed.data.description.length > 0 ? parsed.data.description : null,
      status: parsed.data.status,
      priority: parsed.data.priority,
      dueDate: fromDateInputValue(parsed.data.dueDate),
      assigneeId: parsed.data.assigneeId.length > 0 ? parsed.data.assigneeId : null,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <Input
        label="Judul"
        name="title"
        value={title}
        error={errors.title}
        placeholder="Contoh: Analisis fundamental BBCA"
        onChange={(event) => setTitle(event.target.value)}
      />

      <Textarea
        label="Deskripsi"
        name="description"
        rows={3}
        value={description}
        error={errors.description}
        placeholder="Detail pekerjaan (opsional)"
        onChange={(event) => setDescription(event.target.value)}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <Select
          label="Status"
          name="status"
          value={status}
          error={errors.status}
          onChange={(event) => setStatus(event.target.value as TaskStatus)}
        >
          {Object.values(TaskStatus).map((value) => (
            <option key={value} value={value}>
              {humanizeEnum(value)}
            </option>
          ))}
        </Select>

        <Select
          label="Prioritas"
          name="priority"
          value={priority}
          error={errors.priority}
          onChange={(event) => setPriority(event.target.value as Priority)}
        >
          {Object.values(Priority).map((value) => (
            <option key={value} value={value}>
              {humanizeEnum(value)}
            </option>
          ))}
        </Select>

        <Input
          label="Due date"
          name="dueDate"
          type="date"
          value={dueDate}
          error={errors.dueDate}
          onChange={(event) => setDueDate(event.target.value)}
        />

        <Select
          label="Assignee"
          name="assigneeId"
          value={assigneeId}
          error={errors.assigneeId}
          onChange={(event) => setAssigneeId(event.target.value)}
        >
          <option value="">Belum di-assign</option>
          {users.map((user) => (
            <option key={user.id} value={user.id}>
              {user.name}
            </option>
          ))}
        </Select>
      </div>

      <div className="flex justify-end gap-2 pt-2">
        {onCancel ? (
          <Button variant="secondary" onClick={onCancel}>
            Batal
          </Button>
        ) : null}
        <Button type="submit" isLoading={isSubmitting}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
