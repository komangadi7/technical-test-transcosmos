import type { ApiErrorBody } from '@/types/api';

/**
 * Base URL API. Default `/api` → same-origin lewat rewrite Next (next.config.ts),
 * sehingga cookie httpOnly access/refresh token bekerja tanpa CORS.
 */
export const API_BASE = (process.env.NEXT_PUBLIC_API_BASE ?? '/api').replace(/\/+$/, '');

export class ApiError extends Error {
  readonly status: number;
  readonly payload?: ApiErrorBody;

  constructor(status: number, message: string, payload?: ApiErrorBody) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

export type QueryValue = string | number | boolean | undefined | null;

/** Serialisasi query string; nilai kosong (undefined/null/'') tidak dikirim. */
export const buildQuery = (params?: Record<string, QueryValue>): string => {
  if (!params) return '';
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    search.set(key, String(value));
  }
  const queryString = search.toString();
  return queryString ? `?${queryString}` : '';
};

const safeJson = (text: string): unknown => {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
};

/** Ambil pesan error yang bisa ditampilkan dari body error API. */
export const extractMessage = (payload?: ApiErrorBody): string | undefined => {
  if (!payload?.message) return undefined;
  return Array.isArray(payload.message) ? payload.message.join(', ') : payload.message;
};

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Record<string, QueryValue>;
  signal?: AbortSignal;
}

export async function apiFetch<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, signal } = options;

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}${buildQuery(query)}`, {
      method,
      credentials: 'include',
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error;
    throw new ApiError(0, 'Tidak dapat terhubung ke server. Periksa koneksi Anda.');
  }

  if (response.status === 204) return undefined as T;

  const text = await response.text();
  const payload = text ? safeJson(text) : undefined;

  if (!response.ok) {
    const errorBody = payload as ApiErrorBody | undefined;
    throw new ApiError(
      response.status,
      extractMessage(errorBody) ?? `Permintaan gagal (${response.status})`,
      errorBody,
    );
  }

  return payload as T;
}

/** Pesan error siap tampil dari error apa pun (ApiError, Error, atau lainnya). */
export const toErrorMessage = (error: unknown, fallback = 'Terjadi kesalahan, silakan coba lagi.'): string => {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
};

export const api = {
  get: <T>(path: string, query?: Record<string, QueryValue>, signal?: AbortSignal): Promise<T> =>
    apiFetch<T>(path, { method: 'GET', query, signal }),
  post: <T>(path: string, body?: unknown): Promise<T> => apiFetch<T>(path, { method: 'POST', body }),
  patch: <T>(path: string, body?: unknown): Promise<T> => apiFetch<T>(path, { method: 'PATCH', body }),
  delete: <T>(path: string): Promise<T> => apiFetch<T>(path, { method: 'DELETE' }),
};
