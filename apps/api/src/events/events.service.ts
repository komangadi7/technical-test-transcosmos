import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { isEventName } from '@task-platform/shared';
import { createHash, randomUUID } from 'node:crypto';
import type { Model, QueryFilter } from 'mongoose';
import { paginate, toSkip, type Paginated } from '../common/utils/pagination';
import { CreateEventDto, type EventItemDto } from './dto/create-event.dto';
import { QueryEventsDto } from './dto/query-events.dto';
import { Event } from './schemas/event.schema';

/** Konteks ingest yang berasal dari request (bukan dari body). */
export interface IngestContext {
  userId: string;
  ip?: string;
  userAgent?: string;
}

export interface RejectedEvent {
  eventName: string;
  reason: string;
}

export interface IngestResult {
  accepted: number;
  duplicates: number;
  rejected: RejectedEvent[];
}

export interface EventResponse {
  id: string;
  eventId: string;
  eventName: string;
  userId: string | null;
  properties: Record<string, unknown>;
  occurredAt: Date;
  receivedAt: Date;
  path: string | null;
  userAgent: string | null;
}

export interface EventStats {
  total: number;
  uniqueUsers: number;
  byName: { eventName: string; count: number }[];
  byDay: { date: string; count: number }[];
}

/** TTL cache in-memory agregasi stats (ms). */
export const STATS_CACHE_TTL_MS = 30_000;

interface StatsCacheEntry {
  expiresAt: number;
  data: EventStats;
}

/** Dokumen yang akan di-insert ke MongoDB. */
interface EventInsert {
  eventId: string;
  eventName: string;
  userId: string;
  properties: Record<string, unknown>;
  occurredAt: Date;
  path: string | null;
  ipHash: string | null;
  userAgent: string | null;
}

interface EventLeanDoc {
  _id: unknown;
  eventId: string;
  eventName: string;
  userId?: string | null;
  properties?: Record<string, unknown>;
  occurredAt: Date;
  receivedAt?: Date;
  path?: string | null;
  userAgent?: string | null;
}

const toEventResponse = (doc: EventLeanDoc): EventResponse => ({
  id: String(doc._id),
  eventId: doc.eventId,
  eventName: doc.eventName,
  userId: doc.userId ?? null,
  properties: doc.properties ?? {},
  occurredAt: doc.occurredAt,
  receivedAt: doc.receivedAt ?? doc.occurredAt,
  path: doc.path ?? null,
  userAgent: doc.userAgent ?? null,
});

/** Filter review event (dipakai list & stats). */
export const buildEventFilter = (query: QueryEventsDto): QueryFilter<Event> => {
  const filter: QueryFilter<Event> = {};
  if (query.eventName) filter.eventName = query.eventName;
  if (query.userId) filter.userId = query.userId;
  if (query.from || query.to) {
    filter.occurredAt = {
      ...(query.from ? { $gte: query.from } : {}),
      ...(query.to ? { $lte: query.to } : {}),
    };
  }
  return filter;
};

/** Clamp occurredAt: waktu klien tidak boleh melewati waktu server (mencegah data masa depan). */
export const clampOccurredAt = (occurredAt: string | undefined, serverNow: Date): Date => {
  if (!occurredAt) return serverNow;
  const parsed = new Date(occurredAt);
  if (Number.isNaN(parsed.getTime())) return serverNow;
  return parsed.getTime() > serverNow.getTime() ? serverNow : parsed;
};

@Injectable()
export class EventsService {
  /** Cache agregat stats per filter; dikosongkan setiap ada event baru yang tersimpan. */
  private readonly statsCache = new Map<string, StatsCacheEntry>();

  constructor(
    @InjectModel(Event.name) private readonly eventModel: Model<Event>,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Ingest single event atau batch.
   * Idempoten lewat `eventId` unik: `bulkWrite` dengan `$setOnInsert` + upsert,
   * sehingga pengiriman ulang event yang sama tidak menambah dokumen (dihitung `duplicates`).
   */
  async ingest(dto: CreateEventDto, context: IngestContext): Promise<IngestResult> {
    const now = new Date();
    const items: EventItemDto[] =
      dto.events ??
      [
        {
          eventName: dto.eventName as string,
          eventId: dto.eventId,
          properties: dto.properties,
          occurredAt: dto.occurredAt,
          path: dto.path,
        },
      ];

    const rejected: RejectedEvent[] = [];
    const docs: EventInsert[] = [];

    for (const item of items) {
      if (!isEventName(item.eventName)) {
        rejected.push({ eventName: String(item.eventName), reason: 'eventName tidak ada di whitelist' });
        continue;
      }
      docs.push({
        eventId: item.eventId ?? randomUUID(),
        eventName: item.eventName,
        userId: context.userId,
        properties: item.properties ?? {},
        occurredAt: clampOccurredAt(item.occurredAt, now),
        path: item.path ?? dto.path ?? null,
        ipHash: this.hashIp(context.ip),
        userAgent: context.userAgent ? context.userAgent.slice(0, 300) : null,
      });
    }

    if (docs.length === 0) return { accepted: 0, duplicates: 0, rejected };

    const result = await this.eventModel.bulkWrite(
      docs.map((doc) => ({
        updateOne: {
          filter: { eventId: doc.eventId },
          update: { $setOnInsert: doc },
          upsert: true,
        },
      })),
      { ordered: false },
    );

    // Hanya event yang benar-benar baru yang mengubah agregat; duplikat tidak perlu invalidasi.
    if (result.upsertedCount > 0) this.statsCache.clear();

    return { accepted: result.upsertedCount, duplicates: docs.length - result.upsertedCount, rejected };
  }

  async findMany(query: QueryEventsDto): Promise<Paginated<EventResponse>> {
    const page = query.page;
    const limit = query.limit;
    const filter = buildEventFilter(query);

    const [total, docs] = await Promise.all([
      this.eventModel.countDocuments(filter),
      this.eventModel
        .find(filter)
        .sort({ occurredAt: -1, _id: -1 })
        .skip(toSkip(page, limit))
        .limit(limit)
        .lean(),
    ]);

    return paginate(
      docs.map((doc) => toEventResponse(doc as unknown as EventLeanDoc)),
      total,
      page,
      limit,
    );
  }

  /**
   * Ringkasan agregat memakai `$facet`: per nama event, per hari (occurredAt), total & unique user.
   * Hasil di-cache in-memory per filter selama {@link STATS_CACHE_TTL_MS}; cache dikosongkan
   * saat ingest menyimpan event baru. Asumsi: satu instance API (skala horizontal → ganti Redis).
   */
  async stats(query: QueryEventsDto): Promise<EventStats> {
    const filter = buildEventFilter(query);
    const cacheKey = JSON.stringify(filter);
    const cached = this.statsCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) return cached.data;

    const [result] = await this.eventModel.aggregate<{
      byName: { _id: string; count: number }[];
      byDay: { _id: string; count: number }[];
      totals: { total: number; users: (string | null)[] }[];
    }>([
      { $match: filter },
      {
        $facet: {
          byName: [
            { $group: { _id: '$eventName', count: { $sum: 1 } } },
            { $sort: { count: -1, _id: 1 } },
          ],
          byDay: [
            {
              $group: {
                _id: { $dateToString: { format: '%Y-%m-%d', date: '$occurredAt' } },
                count: { $sum: 1 },
              },
            },
            { $sort: { _id: 1 } },
          ],
          totals: [{ $group: { _id: null, total: { $sum: 1 }, users: { $addToSet: '$userId' } } }],
        },
      },
    ]);

    const totals = result?.totals?.[0];
    const stats: EventStats = {
      total: totals?.total ?? 0,
      uniqueUsers: (totals?.users ?? []).filter(
        (id): id is string => typeof id === 'string' && id.length > 0,
      ).length,
      byName: (result?.byName ?? []).map((row) => ({ eventName: row._id, count: row.count })),
      byDay: (result?.byDay ?? []).map((row) => ({ date: row._id, count: row.count })),
    };

    this.statsCache.set(cacheKey, { expiresAt: Date.now() + STATS_CACHE_TTL_MS, data: stats });
    return stats;
  }

  private hashIp(ip: string | undefined): string | null {
    if (!ip) return null;
    const salt = this.configService.get<string>('EVENT_IP_HASH_SALT', '');
    return createHash('sha256').update(`${salt}:${ip}`).digest('hex');
  }
}
