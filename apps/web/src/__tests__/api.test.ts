import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api, buildQuery, extractMessage, toErrorMessage } from '@/lib/api';

const fakeResponse = (body: unknown, status = 200): Response =>
  ({
    ok: status >= 200 && status < 300,
    status,
    text: async () => (body === undefined ? '' : JSON.stringify(body)),
  }) as unknown as Response;

describe('buildQuery', () => {
  it('menyusun query string dan melewati nilai kosong', () => {
    expect(
      buildQuery({ page: 1, limit: 10, search: 'bbc', status: '', assigneeId: undefined, unassigned: false }),
    ).toBe('?page=1&limit=10&search=bbc&unassigned=false');
  });

  it('string kosong bila tidak ada parameter', () => {
    expect(buildQuery({})).toBe('');
    expect(buildQuery()).toBe('');
  });
});

describe('api', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('GET mengirim credentials include dan mengembalikan JSON', async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse({ data: [{ id: '1' }], meta: { total: 1 } }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await api.get('/tasks', { page: 2, search: 'bbc' });

    expect(result).toEqual({ data: [{ id: '1' }], meta: { total: 1 } });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/tasks?page=2&search=bbc');
    expect(init).toMatchObject({ method: 'GET', credentials: 'include' });
    expect(init.body).toBeUndefined();
  });

  it('POST/PATCH mengirim body JSON', async () => {
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse({ data: { id: 't1' } }, 201));
    vi.stubGlobal('fetch', fetchMock);

    await api.post('/tasks', { title: 'Baru' });
    await api.patch('/tasks/t1', { status: 'DONE' });

    const [postUrl, postInit] = fetchMock.mock.calls[0];
    expect(postUrl).toBe('/api/tasks');
    expect(postInit).toMatchObject({ method: 'POST', credentials: 'include' });
    expect(postInit.headers).toEqual({ 'Content-Type': 'application/json' });
    expect(postInit.body).toBe(JSON.stringify({ title: 'Baru' }));
    expect(fetchMock.mock.calls[1][1]).toMatchObject({ method: 'PATCH' });
  });

  it('melempar ApiError dengan pesan dari body error (array pesan digabung)', async () => {
    const body = {
      statusCode: 400,
      error: 'Bad Request',
      message: ['title harus string', 'priority tidak valid'],
      path: '/api/tasks',
    };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fakeResponse(body, 400)));

    const error = await api.post('/tasks', {}).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(400);
    expect((error as ApiError).message).toBe('title harus string, priority tidak valid');
    expect((error as ApiError).payload).toMatchObject({ path: '/api/tasks' });
  });

  it('menangani 204 tanpa body', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(fakeResponse(undefined, 204)));
    await expect(api.delete('/comments/c1')).resolves.toBeUndefined();
  });

  it('error jaringan dipetakan ke ApiError status 0', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')));
    await expect(api.get('/health')).rejects.toMatchObject({ name: 'ApiError', status: 0 });
  });
});

describe('extractMessage & toErrorMessage', () => {
  it('menggabungkan pesan array dan menangani payload kosong', () => {
    expect(extractMessage({ statusCode: 400, message: ['a', 'b'] })).toBe('a, b');
    expect(extractMessage({ statusCode: 400, message: 'pesan' })).toBe('pesan');
    expect(extractMessage(undefined)).toBeUndefined();
  });

  it('toErrorMessage memprioritaskan pesan ApiError lalu fallback', () => {
    expect(toErrorMessage(new ApiError(403, 'Akses ditolak'))).toBe('Akses ditolak');
    expect(toErrorMessage(new Error('rusak'))).toBe('rusak');
    expect(toErrorMessage(null, 'fallback')).toBe('fallback');
  });
});
