import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Priority, TaskStatus } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import { IsDate, IsEnum, IsOptional, IsString, IsUUID, Length, MaxLength } from 'class-validator';
import { trimString, trimToNull } from '../../common/utils/transform';

export class CreateTaskDto {
  @ApiProperty({ example: 'Analisis fundamental BBCA — valuasi P/E & PBV', minLength: 3, maxLength: 160 })
  @Transform(trimString)
  @IsString({ message: 'title harus string' })
  @Length(3, 160, { message: 'Judul harus 3-160 karakter' })
  title: string;

  @ApiPropertyOptional({ maxLength: 2000, nullable: true })
  @IsOptional()
  @Transform(trimToNull)
  @IsString({ message: 'description harus string' })
  @MaxLength(2000, { message: 'Deskripsi maksimal 2000 karakter' })
  description?: string | null;

  @ApiPropertyOptional({ enum: TaskStatus, default: TaskStatus.TODO })
  @IsOptional()
  @IsEnum(TaskStatus, { message: 'status harus TODO, IN_PROGRESS, IN_REVIEW, atau DONE' })
  status?: TaskStatus;

  @ApiPropertyOptional({ enum: Priority, default: Priority.MEDIUM })
  @IsOptional()
  @IsEnum(Priority, { message: 'priority harus LOW, MEDIUM, HIGH, atau URGENT' })
  priority?: Priority;

  @ApiPropertyOptional({ type: String, format: 'date-time', nullable: true })
  @IsOptional()
  @Type(() => Date)
  @IsDate({ message: 'dueDate harus tanggal ISO 8601 yang valid' })
  dueDate?: Date | null;

  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID('4', { message: 'assigneeId harus UUID' })
  assigneeId?: string | null;
}
