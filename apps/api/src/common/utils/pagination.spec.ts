import { buildPageMeta, paginate, toSkip } from './pagination';

describe('pagination utils', () => {
  describe('buildPageMeta', () => {
    it('menghitung totalPages dan flag navigasi', () => {
      expect(buildPageMeta(45, 2, 20)).toEqual({
        page: 2,
        limit: 20,
        total: 45,
        totalPages: 3,
        hasNextPage: true,
        hasPreviousPage: true,
      });
    });

    it('halaman terakhir tidak punya halaman berikutnya', () => {
      const meta = buildPageMeta(45, 3, 20);
      expect(meta.hasNextPage).toBe(false);
      expect(meta.hasPreviousPage).toBe(true);
    });

    it('hasil kosong → totalPages 0 dan tanpa navigasi', () => {
      expect(buildPageMeta(0, 1, 20)).toEqual({
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPreviousPage: false,
      });
    });

    it('total habis dibagi limit → halaman terakhir penuh', () => {
      const meta = buildPageMeta(40, 2, 20);
      expect(meta.totalPages).toBe(2);
      expect(meta.hasNextPage).toBe(false);
    });
  });

  describe('toSkip', () => {
    it('halaman 1 mulai dari 0, halaman 3 limit 10 mulai dari 20', () => {
      expect(toSkip(1, 10)).toBe(0);
      expect(toSkip(3, 10)).toBe(20);
    });
  });

  describe('paginate', () => {
    it('membungkus data dengan meta yang sesuai', () => {
      const result = paginate([{ id: 'a' }, { id: 'b' }], 12, 2, 2);
      expect(result.data).toHaveLength(2);
      expect(result.meta).toMatchObject({ page: 2, limit: 2, total: 12, totalPages: 6, hasNextPage: true });
    });
  });
});
