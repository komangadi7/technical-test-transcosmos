import type { Role, User } from '@prisma/client';

/** Kolom user yang aman dikirim ke klien (tanpa password_hash). */
export const PUBLIC_USER_SELECT = {
  id: true,
  email: true,
  name: true,
  role: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/** Select ringan untuk relasi (createdBy, assignee, author). */
export const USER_SUMMARY_SELECT = { id: true, email: true, name: true, role: true } as const;

export interface UserSummary {
  id: string;
  email: string;
  name: string;
  role: Role;
}

export const toPublicUser = (user: User): PublicUser => ({
  id: user.id,
  email: user.email,
  name: user.name,
  role: user.role,
  isActive: user.isActive,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});
