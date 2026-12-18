import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_COOKIE_PATH,
  accessCookieOptions,
  clearCookieOptions,
  extractAccessToken,
  parseDurationToMs,
  refreshCookieOptions,
} from './cookies';

describe('cookies utils', () => {
  describe('parseDurationToMs', () => {
    it.each([
      ['15m', 900_000],
      ['7d', 604_800_000],
      ['30s', 30_000],
      ['1h', 3_600_000],
      ['250ms', 250],
      ['1.5h', 5_400_000],
      ['900', 900_000], // tanpa unit dianggap detik
    ])('%s → %i ms', (input, expected) => {
      expect(parseDurationToMs(input)).toBe(expected);
    });

    it('melempar error untuk format tidak valid', () => {
      expect(() => parseDurationToMs('lima belas menit')).toThrow(/Durasi tidak valid/);
      expect(() => parseDurationToMs('')).toThrow(/Durasi tidak valid/);
    });
  });

  describe('cookie options', () => {
    it('access cookie: httpOnly, path /, maxAge sesuai TTL', () => {
      expect(accessCookieOptions(false, 900_000)).toEqual({
        httpOnly: true,
        secure: false,
        sameSite: 'lax',
        path: '/',
        maxAge: 900_000,
      });
    });

    it('refresh cookie dibatasi ke path /api/auth agar tidak terkirim ke semua request', () => {
      const options = refreshCookieOptions(true, 604_800_000);
      expect(options.path).toBe(REFRESH_COOKIE_PATH);
      expect(options.httpOnly).toBe(true);
      expect(options.secure).toBe(true);
    });

    it('clearCookieOptions tidak menyertakan maxAge', () => {
      const options = clearCookieOptions(false, '/api/auth');
      expect(options.path).toBe('/api/auth');
      expect(options).not.toHaveProperty('maxAge');
    });
  });

  describe('extractAccessToken', () => {
    it('mengambil token dari cookie', () => {
      expect(extractAccessToken({ cookies: { [ACCESS_TOKEN_COOKIE]: 'abc' } })).toBe('abc');
    });

    it('fallback ke header Authorization: Bearer', () => {
      expect(extractAccessToken({ headers: { authorization: 'Bearer token-123' } })).toBe('token-123');
      expect(extractAccessToken({ headers: { authorization: 'bearer token-456' } })).toBe('token-456');
    });

    it('cookie diprioritaskan di atas header', () => {
      expect(
        extractAccessToken({
          cookies: { [ACCESS_TOKEN_COOKIE]: 'dari-cookie' },
          headers: { authorization: 'Bearer dari-header' },
        }),
      ).toBe('dari-cookie');
    });

    it('undefined bila tidak ada token atau header bukan Bearer', () => {
      expect(extractAccessToken({})).toBeUndefined();
      expect(extractAccessToken({ cookies: { [ACCESS_TOKEN_COOKIE]: '' } })).toBeUndefined();
      expect(extractAccessToken({ headers: { authorization: 'Basic xyz' } })).toBeUndefined();
    });
  });
});
