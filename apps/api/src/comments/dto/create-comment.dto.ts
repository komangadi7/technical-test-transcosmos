import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';
import { trimString } from '../../common/utils/transform';

export class CreateCommentDto {
  @ApiProperty({ example: 'Sudah saya cek, angkanya sesuai dengan laporan kuartal terakhir.', minLength: 1, maxLength: 2000 })
  @Transform(trimString)
  @IsString({ message: 'body harus string' })
  @Length(1, 2000, { message: 'Komentar harus 1-2000 karakter' })
  body: string;
}
