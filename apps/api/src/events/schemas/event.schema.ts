import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

/**
 * Dokumen event (MongoDB, collection `events`).
 *
 * Desain:
 * - `eventId` unik → idempotensi: event yang dikirim ulang (retry/beacon) tidak menggandakan data.
 * - `eventName` dibatasi whitelist `EVENT_NAMES` (packages/shared) — divalidasi di service.
 * - `properties` heterogen per jenis event (Mixed) → alasan utama memilih NoSQL untuk log.
 * - `occurredAt` = waktu dari klien (di-clamp bila di masa depan), `receivedAt` = waktu server.
 * - Tidak ada FK ke PostgreSQL; hanya `userId` (string) — validasi entity dilakukan saat ingest.
 */
@Schema({
  collection: 'events',
  timestamps: { createdAt: 'receivedAt', updatedAt: false },
  versionKey: false,
})
export class Event {
  @Prop({ type: String, required: true, unique: true })
  eventId: string;

  @Prop({ type: String, required: true, index: true })
  eventName: string;

  @Prop({ type: String, default: null })
  userId: string | null;

  @Prop({ type: Object, default: {} })
  properties: Record<string, unknown>;

  @Prop({ type: Date, required: true })
  occurredAt: Date;

  /** Diisi otomatis oleh mongoose timestamps (createdAt → receivedAt). */
  @Prop({ type: Date })
  receivedAt: Date;

  @Prop({ type: String, default: null })
  ipHash: string | null;

  @Prop({ type: String, default: null })
  userAgent: string | null;

  @Prop({ type: String, default: null })
  path: string | null;
}

export type EventDocument = HydratedDocument<Event>;

export const EventSchema = SchemaFactory.createForClass(Event);

// Index untuk review & agregasi: filter per nama event / user, urut waktu kejadian.
EventSchema.index({ eventName: 1, occurredAt: -1 });
EventSchema.index({ userId: 1, occurredAt: -1 });
EventSchema.index({ occurredAt: -1 });
