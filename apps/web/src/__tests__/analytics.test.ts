import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  FLUSH_INTERVAL_MS,
  MAX_BATCH_SIZE,
  buildEvent,
  flushEvents,
  getQueueLength,
  resetAnalyticsQueue,
  trackEvent,
} from '@/lib/analytics';
import type { EventName } from '@/types/api';

const fakeResponse = (body: unknown, status = 202): Response =>
  ({ ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(body) }) as unknown as Response;

describe('analytics', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetAnalyticsQueue();
  });

  afterEach(() => {
    resetAnalyticsQueue();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('buildEvent melengkapi eventId, occurredAt ISO, dan path', () => {
    const event = buildEvent('page.viewed', { page: 'tasks' }, new Date('2026-12-18T10:00:00.000Z'));

    expect(event.eventId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    expect(event).toMatchObject({
      eventName: 'page.viewed',
      properties: { page: 'tasks' },
      occurredAt: '2026-12-18T10:00:00.000Z',
      path: '/',
    });
  });

  it('trackEvent memasukkan event ke antrean dan menolak nama di luar whitelist', () => {
    const event = trackEvent('task.created', { taskId: 't1' });
    expect(event).not.toBeNull();
    expect(trackEvent('bukan.event' as unknown as EventName)).toBeNull();
    expect(getQueueLength()).toBe(1);
  });

  it('flushEvents mengirim batch ke POST /api/events lalu mengosongkan antrean', async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse({ accepted: 2, duplicates: 0, rejected: [] }));
    vi.stubGlobal('fetch', fetchMock);

    trackEvent('page.viewed', { page: 'dashboard' });
    trackEvent('task.list_viewed', { page: 1 });

    await expect(flushEvents()).resolves.toBe(true);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/events');
    expect(init).toMatchObject({ method: 'POST', credentials: 'include', keepalive: true });

    const payload = JSON.parse(init.body as string) as { events: { eventId: string; eventName: string }[] };
    expect(payload.events).toHaveLength(2);
    expect(payload.events[0]).toMatchObject({ eventName: 'page.viewed' });
    expect(payload.events[0].eventId).toBeTruthy();
    expect(getQueueLength()).toBe(0);
  });

  it('mengirim maksimal 20 event per request dan menyisakan sisanya di antrean', async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse({ accepted: MAX_BATCH_SIZE }));
    vi.stubGlobal('fetch', fetchMock);

    for (let index = 0; index < MAX_BATCH_SIZE + 3; index += 1) trackEvent('page.viewed', { index });
    expect(getQueueLength()).toBe(MAX_BATCH_SIZE + 3);

    await flushEvents();

    const payload = JSON.parse(fetchMock.mock.calls[0][1].body as string) as { events: unknown[] };
    expect(payload.events).toHaveLength(MAX_BATCH_SIZE);
    expect(getQueueLength()).toBe(3);
  });

  it('kegagalan jaringan mengembalikan batch ke antrean', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    trackEvent('page.viewed', { page: 'tasks' });

    await expect(flushEvents()).resolves.toBe(false);
    expect(getQueueLength()).toBe(1);
  });

  it('antrean kosong tidak memanggil fetch', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(flushEvents()).resolves.toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('menjadwalkan flush otomatis setelah FLUSH_INTERVAL_MS', async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse({ accepted: 1 }));
    vi.stubGlobal('fetch', fetchMock);

    trackEvent('page.viewed', { page: 'tasks' });
    expect(fetchMock).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(FLUSH_INTERVAL_MS);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(getQueueLength()).toBe(0);
  });
});
