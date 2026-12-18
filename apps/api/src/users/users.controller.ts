import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiParam, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ACCESS_TOKEN_COOKIE } from '../common/utils/cookies';
import { UpdateUserDto } from './dto/update-user.dto';
import type { PublicUser, UserSummary } from './user.mapper';
import { UsersService } from './users.service';

@ApiTags('users')
@ApiCookieAuth(ACCESS_TOKEN_COOKIE)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({
    summary: 'List user',
    description:
      'Dengan `assignable=true` mengembalikan data ringan user aktif (boleh untuk semua user login, dipakai dropdown assignee). Tanpa parameter itu hanya ADMIN yang boleh melihat seluruh user.',
  })
  @ApiQuery({ name: 'assignable', required: false, type: Boolean })
  async findAll(
    @Query('assignable') assignable: string | undefined,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ data: UserSummary[] | PublicUser[] }> {
    if (assignable === 'true') {
      return { data: await this.usersService.findAssignable() };
    }
    if (user.role !== Role.ADMIN) {
      throw new ForbiddenException('Hanya ADMIN yang dapat melihat seluruh user');
    }
    return { data: await this.usersService.findAll() };
  }

  @Patch(':id')
  @Roles(Role.ADMIN)
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({ summary: 'Update user (ADMIN): nama, role, aktif/nonaktif' })
  async update(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<{ data: PublicUser }> {
    return { data: await this.usersService.update(id, dto, actor) };
  }
}
