import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Priority, TaskStatus } from '@prisma/client';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { paginate, toSkip, type Paginated } from '../common/utils/pagination';
import { PrismaService } from '../prisma/prisma.service';
import { USER_SUMMARY_SELECT } from '../users/user.mapper';
import { CreateTaskDto } from './dto/create-task.dto';
import { QueryTasksDto, type TaskSortField } from './dto/query-tasks.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { canDeleteTask, canEditTask } from './task-policy';

/** Relasi yang selalu disertakan pada response task. */
const TASK_INCLUDE = {
  createdBy: { select: USER_SUMMARY_SELECT },
  assignee: { select: USER_SUMMARY_SELECT },
  _count: { select: { comments: { where: { deletedAt: null } } } },
} satisfies Prisma.TaskInclude;

type TaskWithRelations = Prisma.TaskGetPayload<{ include: typeof TASK_INCLUDE }>;

export type TaskResponse = Omit<TaskWithRelations, '_count'> & { commentCount: number };

const toTaskResponse = (task: TaskWithRelations): TaskResponse => {
  const { _count, ...rest } = task;
  return { ...rest, commentCount: _count.comments };
};

/**
 * Susun filter Prisma dari query list.
 * Pencarian memakai ILIKE '%kata%' pada title & description — didukung GIN trigram index
 * (`tasks_title_trgm_idx`, `tasks_description_trgm_idx`).
 */
export const buildTaskWhere = (query: QueryTasksDto): Prisma.TaskWhereInput => {
  const where: Prisma.TaskWhereInput = { deletedAt: null };

  if (query.status) where.status = query.status;
  if (query.priority) where.priority = query.priority;
  if (query.assigneeId === 'unassigned') where.assigneeId = null;
  else if (query.assigneeId) where.assigneeId = query.assigneeId;

  const search = query.search?.trim();
  if (search) {
    where.OR = [
      { title: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
    ];
  }

  return where;
};

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(query: QueryTasksDto): Promise<Paginated<TaskResponse>> {
    const page = query.page;
    const limit = query.limit;
    const where = buildTaskWhere(query);
    const sortBy: TaskSortField = query.sortBy;
    const orderBy = { [sortBy]: query.sortOrder } as Prisma.TaskOrderByWithRelationInput;

    const [total, tasks] = await this.prisma.$transaction([
      this.prisma.task.count({ where }),
      this.prisma.task.findMany({
        where,
        include: TASK_INCLUDE,
        orderBy,
        skip: toSkip(page, limit),
        take: limit,
      }),
    ]);

    return paginate(tasks.map(toTaskResponse), total, page, limit);
  }

  async findOne(id: string): Promise<TaskResponse> {
    const task = await this.prisma.task.findFirst({
      where: { id, deletedAt: null },
      include: TASK_INCLUDE,
    });
    if (!task) throw new NotFoundException('Task tidak ditemukan');
    return toTaskResponse(task);
  }

  async create(dto: CreateTaskDto, actor: AuthenticatedUser): Promise<TaskResponse> {
    if (dto.assigneeId) await this.assertAssignee(dto.assigneeId);

    const task = await this.prisma.task.create({
      data: {
        title: dto.title,
        description: dto.description ?? null,
        status: dto.status ?? TaskStatus.TODO,
        priority: dto.priority ?? Priority.MEDIUM,
        dueDate: dto.dueDate ?? null,
        createdById: actor.id,
        assigneeId: dto.assigneeId ?? null,
      },
      include: TASK_INCLUDE,
    });

    return toTaskResponse(task);
  }

  async update(id: string, dto: UpdateTaskDto, actor: AuthenticatedUser): Promise<TaskResponse> {
    const existing = await this.prisma.task.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, createdById: true, assigneeId: true },
    });
    if (!existing) throw new NotFoundException('Task tidak ditemukan');
    if (!canEditTask(actor, existing)) {
      throw new ForbiddenException('Anda hanya boleh mengubah task yang Anda buat atau yang di-assign ke Anda');
    }

    const data: Prisma.TaskUpdateInput = {};
    if (dto.title !== undefined) data.title = dto.title;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.status !== undefined) data.status = dto.status;
    if (dto.priority !== undefined) data.priority = dto.priority;
    if (dto.dueDate !== undefined) data.dueDate = dto.dueDate;

    if (dto.assigneeId !== undefined) {
      if (dto.assigneeId === null) {
        data.assignee = { disconnect: true };
      } else {
        await this.assertAssignee(dto.assigneeId);
        data.assignee = { connect: { id: dto.assigneeId } };
      }
    }

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('Tidak ada perubahan yang dikirim');
    }

    const task = await this.prisma.task.update({ where: { id }, data, include: TASK_INCLUDE });
    return toTaskResponse(task);
  }

  /** Soft delete: `deletedAt` diisi, data tetap ada untuk audit. */
  async remove(id: string, actor: AuthenticatedUser): Promise<{ id: string; deletedAt: Date }> {
    if (!canDeleteTask(actor)) {
      throw new ForbiddenException('Hanya ADMIN atau MANAGER yang dapat menghapus task');
    }

    const existing = await this.prisma.task.findFirst({
      where: { id, deletedAt: null },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('Task tidak ditemukan');

    const deleted = await this.prisma.task.update({
      where: { id },
      data: { deletedAt: new Date() },
      select: { id: true, deletedAt: true },
    });

    return { id: deleted.id, deletedAt: deleted.deletedAt as Date };
  }

  private async assertAssignee(assigneeId: string): Promise<void> {
    const assignee = await this.prisma.user.findUnique({
      where: { id: assigneeId },
      select: { id: true, isActive: true },
    });
    if (!assignee || !assignee.isActive) {
      throw new BadRequestException('Assignee tidak ditemukan atau tidak aktif');
    }
  }
}
