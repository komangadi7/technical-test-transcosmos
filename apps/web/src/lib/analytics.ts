import { EVENT_NAMES, isEventName, type EventName } from '@task-platform/shared';
import { API_BASE } from './api';

/**
 * Event tracking client-side.
 *
 * Desain:
 * - Event dikumpulkan di antrean lalu dikirim batch (maks 20 per request) setiap 2 detik,
 *   atau segera saat halaman ditinggalkan (pagehide/visibilitychange) memakai sendBeacon.
 * - Setiap event membawa `eventId` (uuid) → server idempoten, retry tidak menggandakan data.
 * - `eventName` mengikuti whitelist `EVENT_NAMES` di packages/shared (server menolak nama lain).
 * - Bila pengiriman gagal, batch dikembalikan ke depan antrean untuk dicoba lagi.
 */

export interface AnalyticsEvent {
  eventId: string;
  eventName: EventName;
  properties: Record<string, unknown>;
  occurredAt: string;
  path: string;
}

export const MAX_BATCH_SIZE = 20;
export const FLUSH_INTERVAL_MS = 2_000;
export const EVENT_NAME_OPTIONS: readonly EventName[] = EVENT_NAMES;

const queue: AnalyticsEvent[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let listenersAttached = false;

/** UUID v4; fallback untuk lingkungan tanpa crypto.randomUUID. */
export const createEventId = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    const value = char === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
};

/** Bentuk event siap kirim (dipisah agar mudah diuji). */
export const buildEvent = (
  eventName: EventName,
  properties: Record<string, unknown> = {},
  now: Date = new Date(),
): AnalyticsEvent => ({
  eventId: createEventId(),
  eventName,
  properties,
  occurredAt: now.toISOString(),
  path: typeof window === 'undefined' ? '' : window.location.pathname,
});

const scheduleFlush = (): void => {
  if (typeof window === 'undefined' || flushTimer !== null) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flushEvents();
  }, FLUSH_INTERVAL_MS);
};

/** Masukkan event ke antrean. Nama di luar whitelist diabaikan (tidak pernah dikirim). */
export const trackEvent = (eventName: EventName, properties: Record<string, unknown> = {}): AnalyticsEvent | null => {
  if (!isEventName(eventName)) return null;
  const event = buildEvent(eventName, properties);
  queue.push(event);
  scheduleFlush();
  return event;
};

export const getQueueLength = (): number => queue.length;

/** Kosongkan antrean (dipakai di test). */
export const resetAnalyticsQueue = (): void => {
  queue.length = 0;
  if (flushTimer !== null) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
};

/**
 * Kirim satu batch (maks MAX_BATCH_SIZE) ke `POST /api/events`.
 * Mengembalikan true bila berhasil; batch yang gagal dikembalikan ke antrean.
 */
export const flushEvents = async (options: { beacon?: boolean } = {}): Promise<boolean> => {
  if (queue.length === 0) return true;

  const batch = queue.splice(0, Math.min(queue.length, MAX_BATCH_SIZE));
  const payload = JSON.stringify({ events: batch });

  if (options.beacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    try {
      const blob = new Blob([payload], { type: 'application/json' });
      if (navigator.sendBeacon(`${API_BASE}/events`, blob)) return true;
    } catch {
      // lanjut ke fetch di bawah
    }
  }

  try {
    const response = await fetch(`${API_BASE}/events`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    });
    if (!response.ok) throw new Error(`status ${response.status}`);
    if (queue.length > 0) scheduleFlush();
    return true;
  } catch {
    queue.unshift(...batch);
    return false;
  }
};

/**
 * Pasang listener agar antrean di-flush saat tab disembunyikan/ditinggalkan.
 * Mengembalikan fungsi cleanup untuk dipakai di React effect.
 */
export const initAnalytics = (): (() => void) => {
  if (typeof window === 'undefined' || listenersAttached) return () => undefined;
  listenersAttached = true;

  const onVisibilityChange = (): void => {
    if (document.visibilityState === 'hidden') void flushEvents({ beacon: true });
  };
  const onPageHide = (): void => {
    void flushEvents({ beacon: true });
  };

  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('pagehide', onPageHide);

  return () => {
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('pagehide', onPageHide);
    listenersAttached = false;
  };
};
