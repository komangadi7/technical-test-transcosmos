import { Priority, Role, TaskStatus } from '@task-platform/shared';
import type { EventName } from '@task-platform/shared';

// Enum dari packages/shared dipakai ulang sebagai nilai (runtime) sekaligus tipe.
export { Priority, Role, TaskStatus };
export type { EventName };

/** User yang dikembalikan endpoint auth/users (tanpa passwordHash). */
export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  isActive?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

/** Data user ringan pada relasi (createdBy, assignee, author). */
export type UserSummary = Pick<User, 'id' | 'email' | 'name' | 'role'>;

export interface Task {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: Priority;
  dueDate: string | null;
  createdById: string;
  assigneeId: string | null;
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: UserSummary;
  assignee: UserSummary | null;
  commentCount: number;
}

export interface Comment {
  id: string;
  taskId: string;
  authorId: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  author: UserSummary;
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface Paginated<T> {
  data: T[];
  meta: PageMeta;
}

export interface EventRecord {
  id: string;
  eventId: string;
  eventName: EventName;
  userId: string | null;
  properties: Record<string, unknown>;
  occurredAt: string;
  receivedAt: string;
  path: string | null;
  userAgent: string | null;
}

export interface EventStats {
  total: number;
  uniqueUsers: number;
  byName: { eventName: string; count: number }[];
  byDay: { date: string; count: number }[];
}

export interface IngestResult {
  accepted: number;
  duplicates: number;
  rejected: { eventName: string; reason: string }[];
}

/** Format body error konsisten dari HttpExceptionFilter. */
export interface ApiErrorBody {
  statusCode: number;
  error?: string;
  message: string | string[];
  path?: string;
  timestamp?: string;
}

export type TaskSortField = 'createdAt' | 'updatedAt' | 'dueDate' | 'priority' | 'status' | 'title';

export interface TaskQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: TaskStatus | '';
  priority?: Priority | '';
  assigneeId?: string;
  sortBy?: TaskSortField;
  sortOrder?: 'asc' | 'desc';
}

/** Payload create/update task (field opsional boleh null untuk mengosongkan). */
export interface TaskInput {
  title?: string;
  description?: string | null;
  status?: TaskStatus;
  priority?: Priority;
  dueDate?: string | null;
  assigneeId?: string | null;
}

export interface EventQueryParams {
  eventName?: string;
  userId?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}
