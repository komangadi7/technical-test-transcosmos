import type { ConfigService } from '@nestjs/config';
import type { Model } from 'mongoose';
import type { CreateEventDto } from './dto/create-event.dto';
import type { QueryEventsDto } from './dto/query-events.dto';
import { EventsService, STATS_CACHE_TTL_MS } from './events.service';
import type { Event } from './schemas/event.schema';

const baseQuery = (overrides: Partial<QueryEventsDto> = {}): QueryEventsDto =>
  ({ page: 1, limit: 20, ...overrides }) as QueryEventsDto;

/** Baris hasil `$facet` yang dikembalikan `aggregate`. */
const aggregateRow = (total: number) => [
  {
    byName: [{ _id: 'page.viewed', count: total }],
    byDay: [{ _id: '2026-12-18', count: total }],
    totals: [{ total, users: ['user-1'] }],
  },
];

describe('EventsService — cache agregasi stats', () => {
  let service: EventsService;
  let eventModel: { aggregate: jest.Mock; bulkWrite: jest.Mock };

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date('2026-12-18T10:00:00.000Z') });
    eventModel = { aggregate: jest.fn(), bulkWrite: jest.fn() };
    const config = {
      get: (_key: string, defaultValue?: string) => defaultValue,
    } as unknown as ConfigService;
    service = new EventsService(eventModel as unknown as Model<Event>, config);
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('memakai ulang hasil agregasi selama TTL belum lewat', async () => {
    eventModel.aggregate.mockResolvedValue(aggregateRow(3));

    const first = await service.stats(baseQuery());
    const second = await service.stats(baseQuery());

    expect(second).toEqual(first);
    expect(first).toEqual({
      total: 3,
      uniqueUsers: 1,
      byName: [{ eventName: 'page.viewed', count: 3 }],
      byDay: [{ date: '2026-12-18', count: 3 }],
    });
    expect(eventModel.aggregate).toHaveBeenCalledTimes(1);
  });

  it('menghitung ulang setelah TTL lewat', async () => {
    eventModel.aggregate
      .mockResolvedValueOnce(aggregateRow(3))
      .mockResolvedValueOnce(aggregateRow(4));

    expect((await service.stats(baseQuery())).total).toBe(3);
    jest.advanceTimersByTime(STATS_CACHE_TTL_MS + 1);
    expect((await service.stats(baseQuery())).total).toBe(4);
    expect(eventModel.aggregate).toHaveBeenCalledTimes(2);
  });

  it('memisahkan cache per filter', async () => {
    eventModel.aggregate.mockResolvedValue(aggregateRow(1));

    await service.stats(baseQuery());
    await service.stats(baseQuery({ eventName: 'task.created' }));
    await service.stats(baseQuery());

    expect(eventModel.aggregate).toHaveBeenCalledTimes(2);
  });

  it('mengosongkan cache saat ingest menyimpan event baru', async () => {
    eventModel.aggregate
      .mockResolvedValueOnce(aggregateRow(1))
      .mockResolvedValueOnce(aggregateRow(2));
    eventModel.bulkWrite.mockResolvedValue({ upsertedCount: 1 });

    expect((await service.stats(baseQuery())).total).toBe(1);

    const dto: CreateEventDto = { eventName: 'page.viewed' };
    const result = await service.ingest(dto, { userId: 'user-1' });
    expect(result.accepted).toBe(1);

    expect((await service.stats(baseQuery())).total).toBe(2);
    expect(eventModel.aggregate).toHaveBeenCalledTimes(2);
  });

  it('tidak mengosongkan cache bila ingest hanya berisi duplikat', async () => {
    eventModel.aggregate.mockResolvedValue(aggregateRow(1));
    eventModel.bulkWrite.mockResolvedValue({ upsertedCount: 0 });

    expect((await service.stats(baseQuery())).total).toBe(1);

    const dto: CreateEventDto = { eventName: 'page.viewed' };
    const result = await service.ingest(dto, { userId: 'user-1' });
    expect(result).toEqual({ accepted: 0, duplicates: 1, rejected: [] });

    expect((await service.stats(baseQuery())).total).toBe(1);
    expect(eventModel.aggregate).toHaveBeenCalledTimes(1);
  });
});
