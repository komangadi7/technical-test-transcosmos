/**
 * Whitelist nama event yang diizinkan untuk event tracking.
 * Server menolak event dengan nama di luar daftar ini.
 */
export const EVENT_NAMES = [
  'auth.registered',
  'auth.logged_in',
  'auth.logged_out',
  'page.viewed',
  'task.list_viewed',
  'task.searched',
  'task.created',
  'task.updated',
  'task.status_changed',
  'task.deleted',
  'comment.created',
  'comment.deleted',
] as const;

export type EventName = (typeof EVENT_NAMES)[number];

export const isEventName = (value: string): value is EventName =>
  (EVENT_NAMES as readonly string[]).includes(value);
