import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, Length, Matches } from 'class-validator';
import { normalizeEmail, trimString } from '../../common/utils/transform';

export class RegisterDto {
  @ApiProperty({ example: 'analyst@taskplatform.test' })
  @Transform(normalizeEmail)
  @IsEmail({}, { message: 'Format email tidak valid' })
  email: string;

  @ApiProperty({ example: 'Analyst Baru', minLength: 2, maxLength: 80 })
  @Transform(trimString)
  @IsString()
  @Length(2, 80, { message: 'Nama harus 2-80 karakter' })
  name: string;

  @ApiProperty({ example: 'Password123!', minLength: 8, maxLength: 72 })
  @IsString()
  @Length(8, 72, { message: 'Password harus 8-72 karakter' })
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, { message: 'Password harus mengandung huruf dan angka' })
  password: string;
}
