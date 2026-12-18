import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateUserDto } from './dto/update-user.dto';
import {
  PUBLIC_USER_SELECT,
  USER_SUMMARY_SELECT,
  type PublicUser,
  type UserSummary,
} from './user.mapper';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  /** List ringan (id, email, nama, role) untuk dropdown assignee — hanya user aktif. */
  async findAssignable(): Promise<UserSummary[]> {
    return this.prisma.user.findMany({
      where: { isActive: true },
      select: USER_SUMMARY_SELECT,
      orderBy: { name: 'asc' },
    });
  }

  async findAll(): Promise<PublicUser[]> {
    return this.prisma.user.findMany({ select: PUBLIC_USER_SELECT, orderBy: { createdAt: 'asc' } });
  }

  async update(id: string, dto: UpdateUserDto, actor: AuthenticatedUser): Promise<PublicUser> {
    const user = await this.prisma.user.findUnique({ where: { id }, select: { id: true, role: true } });
    if (!user) throw new NotFoundException('User tidak ditemukan');

    if (actor.id === id && dto.isActive === false) {
      throw new BadRequestException('Tidak dapat menonaktifkan akun sendiri');
    }
    if (actor.id === id && dto.role !== undefined && dto.role !== user.role) {
      throw new BadRequestException('Tidak dapat mengubah role akun sendiri');
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.role !== undefined ? { role: dto.role } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
      select: PUBLIC_USER_SELECT,
    });

    if (dto.isActive === false) {
      // Akun dinonaktifkan → semua sesi refresh yang masih hidup dicabut.
      await this.prisma.refreshToken.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    return updated;
  }
}
