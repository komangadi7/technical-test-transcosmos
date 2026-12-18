import type { CookieOptions } from 'express';

export const ACCESS_TOKEN_COOKIE = 'access_token';
export const REFRESH_TOKEN_COOKIE = 'refresh_token';
/** Refresh token hanya dikirim browser ke endpoint auth (refresh & logout). */
export const REFRESH_COOKIE_PATH = '/api/auth';

const UNIT_IN_MS: Record<string, number> = {
  ms: 1,
  s: 1_000,
  m: 60_000,
  h: 3_600_000,
  d: 86_400_000,
};

/**
 * Konversi durasi ala `ms` ke milidetik.
 * Contoh: '15m' → 900000, '7d' → 604800000, '30s' → 30000, '500' → 500000 (dianggap detik).
 */
export const parseDurationToMs = (value: string): number => {
  const match = /^(\d+(?:\.\d+)?)\s*(ms|s|m|h|d)?$/i.exec(value.trim());
  if (!match) throw new Error(`Durasi tidak valid: "${value}"`);
  const amount = Number(match[1]);
  const unit = (match[2] ?? 's').toLowerCase();
  return Math.round(amount * (UNIT_IN_MS[unit] ?? 1_000));
};

export const accessCookieOptions = (secure: boolean, maxAgeMs: number): CookieOptions => ({
  httpOnly: true,
  secure,
  sameSite: 'lax',
  path: '/',
  maxAge: maxAgeMs,
});

export const refreshCookieOptions = (secure: boolean, maxAgeMs: number): CookieOptions => ({
  httpOnly: true,
  secure,
  sameSite: 'lax',
  path: REFRESH_COOKIE_PATH,
  maxAge: maxAgeMs,
});

/** Opsi untuk menghapus cookie (maxAge tidak diset, browser langsung membuang). */
export const clearCookieOptions = (secure: boolean, path: string): CookieOptions => ({
  httpOnly: true,
  secure,
  sameSite: 'lax',
  path,
});

/**
 * Ambil access token dari cookie `access_token`, fallback ke header `Authorization: Bearer`
 * (memudahkan pengujian manual dengan curl/Postman).
 */
export const extractAccessToken = (request: {
  headers?: Record<string, unknown>;
  cookies?: Record<string, string | undefined>;
}): string | undefined => {
  const fromCookie = request.cookies?.[ACCESS_TOKEN_COOKIE];
  if (typeof fromCookie === 'string' && fromCookie.length > 0) return fromCookie;

  const header = request.headers?.authorization;
  if (typeof header === 'string' && header.toLowerCase().startsWith('bearer ')) {
    const token = header.slice(7).trim();
    if (token.length > 0) return token;
  }
  return undefined;
};
