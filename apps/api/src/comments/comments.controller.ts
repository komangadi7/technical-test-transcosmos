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
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { ACCESS_TOKEN_COOKIE } from '../common/utils/cookies';
import { CommentsService } from './comments.service';
import { CreateCommentDto } from './dto/create-comment.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';

@ApiTags('comments')
@ApiCookieAuth(ACCESS_TOKEN_COOKIE)
@Controller()
export class CommentsController {
  constructor(private readonly commentsService: CommentsService) {}

  @Get('tasks/:taskId/comments')
  @ApiParam({ name: 'taskId', format: 'uuid' })
  @ApiOperation({ summary: 'List komentar sebuah task (urut lama → baru)' })
  async findAll(@Param('taskId', new ParseUUIDPipe({ version: '4' })) taskId: string) {
    return { data: await this.commentsService.findAll(taskId) };
  }

  @Post('tasks/:taskId/comments')
  @ApiParam({ name: 'taskId', format: 'uuid' })
  @ApiOperation({ summary: 'Tambah komentar pada task' })
  async create(
    @Param('taskId', new ParseUUIDPipe({ version: '4' })) taskId: string,
    @Body() dto: CreateCommentDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return { data: await this.commentsService.create(taskId, dto, user) };
  }

  @Patch('comments/:id')
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({ summary: 'Edit komentar (penulis atau ADMIN)' })
  async update(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: UpdateCommentDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return { data: await this.commentsService.update(id, dto, user) };
  }

  @Delete('comments/:id')
  @HttpCode(HttpStatus.OK)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({ summary: 'Soft delete komentar (penulis atau ADMIN)' })
  async remove(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return { data: await this.commentsService.remove(id, user) };
  }
}
