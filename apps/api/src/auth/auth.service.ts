import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma, User } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { createHash, randomUUID } from 'node:crypto';
import { parseDurationToMs } from '../common/utils/cookies';
import { PrismaService } from '../prisma/prisma.service';
import { toPublicUser, type PublicUser } from '../users/user.mapper';
import type { AccessTokenPayload, AuthTokens, RefreshTokenPayload, TokenSubject } from './auth.types';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

const BCRYPT_ROUNDS = 10;
/** Hash dummy untuk menyamakan biaya bcrypt saat email tidak ditemukan. */
const DUMMY_HASH = '$2b$10$CwTycUXWue0Thq9StjUM0uJ8DPLKXt1FYlwYpQW2G3cAwNK8WyFie';

export interface AuthResult {
  user: PublicUser;
  tokens: AuthTokens;
}

/**
 * Autentikasi berbasis cookie httpOnly:
 * - access token JWT (default 15 menit) → cookie `access_token`
 * - refresh token JWT (default 7 hari) → cookie `refresh_token` (path /api/auth), hash-nya disimpan di SQL
 *
 * Refresh token dirotasi setiap dipakai: token lama dicabut (revokedAt) dan token baru diterbitkan.
 * Pemakaian ulang token yang sudah dicabut akan ditolak 401.
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  async register(dto: RegisterDto): Promise<AuthResult> {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) throw new ConflictException('Email sudah terdaftar');

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    let user: User;
    try {
      user = await this.prisma.user.create({
        data: { email: dto.email, name: dto.name, passwordHash },
      });
    } catch (error) {
      // Race condition: dua registrasi email sama berbarengan → unique constraint.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Email sudah terdaftar');
      }
      throw error;
    }

    const tokens = await this.issueTokens(user);
    return { user: toPublicUser(user), tokens };
  }

  async login(dto: LoginDto): Promise<AuthResult> {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    // Tetap jalankan bcrypt saat email tidak terdaftar agar waktu respons tidak membocorkan
    // apakah sebuah email terdaftar.
    const passwordMatches = await bcrypt.compare(dto.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !passwordMatches) throw new UnauthorizedException('Email atau password salah');
    if (!user.isActive) throw new UnauthorizedException('Akun tidak aktif, hubungi admin');

    const tokens = await this.issueTokens(user);
    return { user: toPublicUser(user), tokens };
  }

  async refresh(refreshToken: string | undefined): Promise<AuthResult> {
    if (!refreshToken) throw new UnauthorizedException('Refresh token tidak ditemukan');

    let payload: RefreshTokenPayload;
    try {
      payload = await this.jwtService.verifyAsync<RefreshTokenPayload>(refreshToken, {
        secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Refresh token tidak valid atau kedaluwarsa');
    }
    if (payload.type !== 'refresh') throw new UnauthorizedException('Jenis token tidak valid');

    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash: this.hashToken(refreshToken) },
      include: { user: true },
    });
    if (!stored || stored.revokedAt || stored.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException('Sesi telah berakhir, silakan login kembali');
    }
    if (!stored.user.isActive) throw new UnauthorizedException('Akun tidak aktif, hubungi admin');

    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    const tokens = await this.issueTokens(stored.user);
    return { user: toPublicUser(stored.user), tokens };
  }

  /** Cabut refresh token yang sedang dipakai (idempoten: token tidak dikenal → no-op). */
  async logout(refreshToken: string | undefined): Promise<void> {
    if (!refreshToken) return;
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash: this.hashToken(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async me(userId: string): Promise<PublicUser> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new UnauthorizedException('Akun tidak ditemukan');
    return toPublicUser(user);
  }

  private async issueTokens(user: TokenSubject): Promise<AuthTokens> {
    const accessTtl = this.configService.get<string>('JWT_ACCESS_TTL', '15m');
    const refreshTtl = this.configService.get<string>('JWT_REFRESH_TTL', '7d');
    const accessMaxAgeMs = parseDurationToMs(accessTtl);
    const refreshMaxAgeMs = parseDurationToMs(refreshTtl);

    const accessPayload: AccessTokenPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      type: 'access',
    };
    const refreshPayload: RefreshTokenPayload = {
      sub: user.id,
      jti: randomUUID(),
      type: 'refresh',
    };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(accessPayload, {
        secret: this.configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
        expiresIn: Math.floor(accessMaxAgeMs / 1000),
      }),
      this.jwtService.signAsync(refreshPayload, {
        secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
        expiresIn: Math.floor(refreshMaxAgeMs / 1000),
      }),
    ]);

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: this.hashToken(refreshToken),
        expiresAt: new Date(Date.now() + refreshMaxAgeMs),
      },
    });

    return { accessToken, refreshToken, accessMaxAgeMs, refreshMaxAgeMs };
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
