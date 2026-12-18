import { Role } from '@prisma/client';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';

/** Data minimal task yang dibutuhkan untuk evaluasi policy. */
export interface TaskOwnership {
  createdById: string;
  assigneeId: string | null;
}

/** ADMIN dan MANAGER boleh mengelola task milik siapa pun. */
export const isElevatedRole = (role: Role): boolean => role === Role.ADMIN || role === Role.MANAGER;

/**
 * Matrix update task:
 * - ADMIN / MANAGER → semua task
 * - MEMBER → hanya task yang ia buat atau yang di-assign kepadanya
 */
export const canEditTask = (user: Pick<AuthenticatedUser, 'id' | 'role'>, task: TaskOwnership): boolean =>
  isElevatedRole(user.role) || task.createdById === user.id || task.assigneeId === user.id;

/** Hapus task (soft delete): hanya ADMIN dan MANAGER. */
export const canDeleteTask = (user: Pick<AuthenticatedUser, 'role'>): boolean => isElevatedRole(user.role);

/** Edit/hapus komentar: penulis komentar atau ADMIN. */
export const canModifyComment = (
  user: Pick<AuthenticatedUser, 'id' | 'role'>,
  comment: { authorId: string },
): boolean => user.role === Role.ADMIN || comment.authorId === user.id;
