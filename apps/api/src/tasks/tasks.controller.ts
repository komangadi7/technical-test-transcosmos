import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ACCESS_TOKEN_COOKIE } from '../common/utils/cookies';
import type { Paginated } from '../common/utils/pagination';
import { CreateTaskDto } from './dto/create-task.dto';
import { QueryTasksDto } from './dto/query-tasks.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { TasksService, type TaskResponse } from './tasks.service';

@ApiTags('tasks')
@ApiCookieAuth(ACCESS_TOKEN_COOKIE)
@Controller('tasks')
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Get()
  @ApiOperation({ summary: 'List task (filter, search, sort, pagination). Task soft-deleted tidak ikut.' })
  async findAll(@Query() query: QueryTasksDto): Promise<Paginated<TaskResponse>> {
    return this.tasksService.findAll(query);
  }

  @Post()
  @ApiOperation({ summary: 'Buat task (creator = user yang login)' })
  async create(
    @Body() dto: CreateTaskDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ data: TaskResponse }> {
    return { data: await this.tasksService.create(dto, user) };
  }

  @Get(':id')
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({ summary: 'Detail task beserta relasi pembuat/assignee dan jumlah komentar' })
  async findOne(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string): Promise<{ data: TaskResponse }> {
    return { data: await this.tasksService.findOne(id) };
  }

  @Patch(':id')
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({
    summary: 'Update task (ADMIN/MANAGER atau creator/assignee)',
    description: 'Kirim `assigneeId: null` untuk melepas assignee, `description: null` untuk mengosongkan deskripsi.',
  })
  async update(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: UpdateTaskDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ data: TaskResponse }> {
    return { data: await this.tasksService.update(id, dto, user) };
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.MANAGER)
  @HttpCode(HttpStatus.OK)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({ summary: 'Soft delete task (ADMIN/MANAGER)' })
  async remove(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ data: { id: string; deletedAt: Date } }> {
    return { data: await this.tasksService.remove(id, user) };
  }
}
