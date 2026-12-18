import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDate, IsIn, IsOptional, IsString, IsUUID } from 'class-validator';
import { EVENT_NAMES } from '@task-platform/shared';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

const EVENT_NAME_LIST = [...EVENT_NAMES];

export class QueryEventsDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: EVENT_NAME_LIST })
  @IsOptional()
  @IsIn(EVENT_NAME_LIST, { message: `eventName harus salah satu dari: ${EVENT_NAMES.join(', ')}` })
  eventName?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID('4', { message: 'userId harus UUID' })
  userId?: string;

  @ApiPropertyOptional({ format: 'date-time', description: 'Batas bawah occurredAt' })
  @IsOptional()
  @Type(() => Date)
  @IsDate({ message: 'from harus tanggal ISO 8601 yang valid' })
  from?: Date;

  @ApiPropertyOptional({ format: 'date-time', description: 'Batas atas occurredAt' })
  @IsOptional()
  @Type(() => Date)
  @IsDate({ message: 'to harus tanggal ISO 8601 yang valid' })
  to?: Date;
}
