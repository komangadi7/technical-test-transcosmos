import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { Comment } from '@prisma/client';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { canModifyComment } from '../tasks/task-policy';
import { USER_SUMMARY_SELECT, type UserSummary } from '../users/user.mapper';
import { CreateCommentDto } from './dto/create-comment.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';

type CommentWithAuthor = Comment & { author: UserSummary };

@Injectable()
export class CommentsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(taskId: string): Promise<CommentWithAuthor[]> {
    await this.assertTaskExists(taskId);
    return this.prisma.comment.findMany({
      where: { taskId, deletedAt: null },
      include: { author: { select: USER_SUMMARY_SELECT } },
      orderBy: { createdAt: 'asc' },
    });
  }

  async create(taskId: string, dto: CreateCommentDto, actor: AuthenticatedUser): Promise<CommentWithAuthor> {
    await this.assertTaskExists(taskId);
    return this.prisma.comment.create({
      data: { taskId, authorId: actor.id, body: dto.body },
      include: { author: { select: USER_SUMMARY_SELECT } },
    });
  }

  async update(commentId: string, dto: UpdateCommentDto, actor: AuthenticatedUser): Promise<CommentWithAuthor> {
    const comment = await this.findModifiable(commentId, actor);
    if (dto.body === undefined) throw new BadRequestException('Tidak ada perubahan yang dikirim');

    return this.prisma.comment.update({
      where: { id: comment.id },
      data: { body: dto.body },
      include: { author: { select: USER_SUMMARY_SELECT } },
    });
  }

  async remove(commentId: string, actor: AuthenticatedUser): Promise<{ id: string; deletedAt: Date }> {
    const comment = await this.findModifiable(commentId, actor);
    const deleted = await this.prisma.comment.update({
      where: { id: comment.id },
      data: { deletedAt: new Date() },
      select: { id: true, deletedAt: true },
    });
    return { id: deleted.id, deletedAt: deleted.deletedAt as Date };
  }

  private async assertTaskExists(taskId: string): Promise<void> {
    const task = await this.prisma.task.findFirst({ where: { id: taskId, deletedAt: null }, select: { id: true } });
    if (!task) throw new NotFoundException('Task tidak ditemukan');
  }

  /** Komentar harus ada, task-nya belum dihapus, dan aktor adalah penulis atau ADMIN. */
  private async findModifiable(commentId: string, actor: AuthenticatedUser): Promise<Comment> {
    const comment = await this.prisma.comment.findFirst({
      where: { id: commentId, deletedAt: null, task: { deletedAt: null } },
    });
    if (!comment) throw new NotFoundException('Komentar tidak ditemukan');
    if (!canModifyComment(actor, comment)) {
      throw new ForbiddenException('Anda hanya boleh mengubah atau menghapus komentar sendiri');
    }
    return comment;
  }
}
