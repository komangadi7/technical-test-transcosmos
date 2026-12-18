import { plainToInstance } from 'class-transformer';
import {
  IsBooleanString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  MinLength,
  validateSync,
} from 'class-validator';

/**
 * Kontrak environment variables API.
 * Divalidasi sekali saat boot (ConfigModule.forRoot({ validate })) agar salah konfigurasi
 * gagal cepat dengan pesan jelas, bukan error misterius saat request pertama.
 */
export class EnvironmentVariables {
  @IsOptional()
  @IsIn(['development', 'test', 'production'])
  NODE_ENV: string = 'development';

  @IsOptional()
  @IsInt({ message: 'PORT harus angka' })
  @Min(1)
  PORT: number = 4000;

  @IsString()
  @IsNotEmpty({ message: 'DATABASE_URL wajib diisi' })
  DATABASE_URL!: string;

  @IsString()
  @IsNotEmpty({ message: 'MONGO_URI wajib diisi' })
  MONGO_URI!: string;

  @IsString()
  @MinLength(16, { message: 'JWT_ACCESS_SECRET minimal 16 karakter' })
  JWT_ACCESS_SECRET!: string;

  @IsOptional()
  @IsString()
  JWT_ACCESS_TTL: string = '15m';

  @IsString()
  @MinLength(16, { message: 'JWT_REFRESH_SECRET minimal 16 karakter' })
  JWT_REFRESH_SECRET!: string;

  @IsOptional()
  @IsString()
  JWT_REFRESH_TTL: string = '7d';

  @IsOptional()
  @IsBooleanString({ message: 'COOKIE_SECURE harus "true" atau "false"' })
  COOKIE_SECURE: string = 'false';

  @IsOptional()
  @IsString()
  CORS_ORIGIN: string = 'http://localhost:3000';

  @IsOptional()
  @IsString()
  EVENT_IP_HASH_SALT: string = 'local-dev-ip-salt';
}

export function validateEnv(config: Record<string, unknown>): EnvironmentVariables {
  const validated = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
    exposeDefaultValues: true,
  });

  const errors = validateSync(validated, { skipMissingProperties: false, whitelist: false });
  if (errors.length > 0) {
    const details = errors
      .map((error) => `${error.property}: ${Object.values(error.constraints ?? {}).join(', ')}`)
      .join('; ');
    throw new Error(`Konfigurasi environment tidak valid → ${details}`);
  }

  return validated;
}
