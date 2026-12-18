import { ApiPropertyOptional } from '@nestjs/swagger';
import { Priority, TaskStatus } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEnum, IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { trimString } from '../../common/utils/transform';

export const TASK_SORT_FIELDS = ['createdAt', 'updatedAt', 'dueDate', 'priority', 'status', 'title'] as const;
export type TaskSortField = (typeof TASK_SORT_FIELDS)[number];

/** UUID v4 atau literal "unassigned" (task tanpa assignee). */
const UUID_OR_UNASSIGNED =
  /^(unassigned|[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i;

export class QueryTasksDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: 'Cari pada judul & deskripsi (case-insensitive, memakai index trigram)' })
  @IsOptional()
  @Transform(trimString)
  @IsString({ message: 'search harus string' })
  @MaxLength(120, { message: 'search maksimal 120 karakter' })
  search?: string;

  @ApiPropertyOptional({ enum: TaskStatus })
  @IsOptional()
  @IsEnum(TaskStatus, { message: 'status harus TODO, IN_PROGRESS, IN_REVIEW, atau DONE' })
  status?: TaskStatus;

  @ApiPropertyOptional({ enum: Priority })
  @IsOptional()
  @IsEnum(Priority, { message: 'priority harus LOW, MEDIUM, HIGH, atau URGENT' })
  priority?: Priority;

  @ApiPropertyOptional({ description: 'UUID assignee, atau "unassigned"' })
  @IsOptional()
  @IsString({ message: 'assigneeId harus string' })
  @Matches(UUID_OR_UNASSIGNED, { message: 'assigneeId harus UUID atau "unassigned"' })
  assigneeId?: string;

  @ApiPropertyOptional({ enum: TASK_SORT_FIELDS, default: 'createdAt' })
  @IsOptional()
  @IsIn(TASK_SORT_FIELDS, { message: `sortBy harus salah satu dari: ${TASK_SORT_FIELDS.join(', ')}` })
  sortBy: TaskSortField = 'createdAt';

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'desc' })
  @IsOptional()
  @IsIn(['asc', 'desc'], { message: 'sortOrder harus asc atau desc' })
  sortOrder: 'asc' | 'desc' = 'desc';
}
