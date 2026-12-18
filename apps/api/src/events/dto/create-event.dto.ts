import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsISO8601,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { EVENT_NAMES } from '@task-platform/shared';

export const MAX_EVENTS_PER_BATCH = 50;
const EVENT_NAME_LIST = [...EVENT_NAMES];

/** Satu item event (dipakai untuk single event maupun item di dalam `events[]`). */
export class EventItemDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Idempotency key dari klien; dibuat server bila kosong' })
  @IsOptional()
  @IsUUID('4', { message: 'eventId harus UUID' })
  eventId?: string;

  @ApiProperty({ enum: EVENT_NAME_LIST, example: 'page.viewed' })
  @IsString({ message: 'eventName harus string' })
  @MaxLength(64)
  eventName: string;

  @ApiPropertyOptional({ type: Object, description: 'Atribut tambahan bebas per jenis event' })
  @IsOptional()
  @IsObject({ message: 'properties harus objek' })
  properties?: Record<string, unknown>;

  @ApiPropertyOptional({ format: 'date-time', description: 'Waktu kejadian menurut klien (di-clamp ke waktu server bila di masa depan)' })
  @IsOptional()
  @IsISO8601({ strict: false }, { message: 'occurredAt harus ISO 8601' })
  occurredAt?: string;

  @ApiPropertyOptional({ example: '/dashboard' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  path?: string;
}

/**
 * Body `POST /events` mendukung dua bentuk:
 * - single: `{ eventName, eventId?, properties?, occurredAt?, path? }`
 * - batch:  `{ events: [ { eventName, ... }, ... ] }` (maks 50)
 *
 * Untuk single event, nama di luar whitelist ditolak 400 oleh validasi.
 * Untuk batch, item dengan nama di luar whitelist dipisahkan ke `rejected` (item valid tetap disimpan).
 */
export class CreateEventDto {
  @ApiPropertyOptional({ enum: EVENT_NAME_LIST, example: 'page.viewed' })
  @ValidateIf((dto: CreateEventDto) => dto.events === undefined)
  @IsString({ message: 'eventName harus string' })
  @IsIn(EVENT_NAME_LIST, { message: `eventName tidak dikenal. Pilihan: ${EVENT_NAMES.join(', ')}` })
  eventName?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Idempotency key; dibuat server bila kosong' })
  @ValidateIf((dto: CreateEventDto) => dto.events === undefined)
  @IsOptional()
  @IsUUID('4', { message: 'eventId harus UUID' })
  eventId?: string;

  @ApiPropertyOptional({ type: Object, description: 'Atribut tambahan bebas per jenis event' })
  @ValidateIf((dto: CreateEventDto) => dto.events === undefined)
  @IsOptional()
  @IsObject({ message: 'properties harus objek' })
  properties?: Record<string, unknown>;

  @ApiPropertyOptional({ format: 'date-time', description: 'Waktu kejadian menurut klien (di-clamp ke waktu server bila di masa depan)' })
  @ValidateIf((dto: CreateEventDto) => dto.events === undefined)
  @IsOptional()
  @IsISO8601({ strict: false }, { message: 'occurredAt harus ISO 8601' })
  occurredAt?: string;

  @ApiPropertyOptional({ example: '/dashboard' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  path?: string;

  @ApiPropertyOptional({ type: [EventItemDto], description: 'Batch event (maks 50)' })
  @ValidateIf((dto: CreateEventDto) => dto.eventName === undefined)
  @IsArray({ message: 'events harus array' })
  @ArrayMinSize(1, { message: 'events minimal berisi 1 item' })
  @ArrayMaxSize(MAX_EVENTS_PER_BATCH, { message: `events maksimal ${MAX_EVENTS_PER_BATCH} item` })
  @ValidateNested({ each: true })
  @Type(() => EventItemDto)
  events?: EventItemDto[];
}
