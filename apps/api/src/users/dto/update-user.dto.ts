import { ApiPropertyOptional } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional, IsString, Length } from 'class-validator';
import { trimString } from '../../common/utils/transform';

export class UpdateUserDto {
  @ApiPropertyOptional({ example: 'Nama Baru' })
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @Length(2, 80, { message: 'Nama harus 2-80 karakter' })
  name?: string;

  @ApiPropertyOptional({ enum: Role })
  @IsOptional()
  @IsEnum(Role, { message: 'role harus ADMIN, MANAGER, atau MEMBER' })
  role?: Role;

  @ApiPropertyOptional({ description: 'Nonaktifkan akun tanpa menghapus datanya' })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
