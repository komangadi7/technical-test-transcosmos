import { buildEventFilter, clampOccurredAt } from './events.service';
import type { QueryEventsDto } from './dto/query-events.dto';

describe('events helpers', () => {
  describe('clampOccurredAt', () => {
    const serverNow = new Date('2026-12-18T10:00:00.000Z');

    it('memakai waktu server bila klien tidak mengirim occurredAt', () => {
      expect(clampOccurredAt(undefined, serverNow)).toBe(serverNow);
    });

    it('mempertahankan waktu lampau dari klien', () => {
      const past = '2026-12-18T09:30:00.000Z';
      expect(clampOccurredAt(past, serverNow).toISOString()).toBe(past);
    });

    it('meng-clamp waktu di masa depan ke waktu server', () => {
      const future = '2027-01-01T00:00:00.000Z';
      expect(clampOccurredAt(future, serverNow)).toBe(serverNow);
    });

    it('string tidak valid → fallback ke waktu server', () => {
      expect(clampOccurredAt('bukan-tanggal', serverNow)).toBe(serverNow);
    });
  });

  describe('buildEventFilter', () => {
    it('kosong bila tanpa filter', () => {
      expect(buildEventFilter({ page: 1, limit: 20 } as QueryEventsDto)).toEqual({});
    });

    it('menerjemahkan eventName, userId, from, to ke filter Mongo', () => {
      const from = new Date('2026-12-01T00:00:00.000Z');
      const to = new Date('2026-12-18T23:59:59.000Z');
      expect(
        buildEventFilter({
          page: 1,
          limit: 20,
          eventName: 'task.created',
          userId: '00000000-0000-4000-8000-000000000003',
          from,
          to,
        } as QueryEventsDto),
      ).toEqual({
        eventName: 'task.created',
        userId: '00000000-0000-4000-8000-000000000003',
        occurredAt: { $gte: from, $lte: to },
      });
    });

    it('hanya mengisi batas yang dikirim', () => {
      const from = new Date('2026-12-01T00:00:00.000Z');
      expect(buildEventFilter({ page: 1, limit: 20, from } as QueryEventsDto)).toEqual({
        occurredAt: { $gte: from },
      });
    });
  });
});
