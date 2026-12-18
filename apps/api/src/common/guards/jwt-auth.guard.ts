import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import type { AccessTokenPayload } from '../../auth/auth.types';
import { PrismaService } from '../../prisma/prisma.service';
import type { AuthenticatedUser } from '../decorators/current-user.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { extractAccessToken } from '../utils/cookies';

/**
 * Guard global (APP_GUARD): memverifikasi access token dari cookie httpOnly
 * (fallback `Authorization: Bearer`) lalu memuat user terbaru dari PostgreSQL.
 *
 * Memuat user dari DB (bukan hanya mempercayai klaim token) membuat perubahan role
 * dan penonaktifan akun langsung berlaku tanpa menunggu token kedaluwarsa.
 * Route dengan decorator `@Public()` dilewati.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    const token = extractAccessToken(request);
    if (!token) throw new UnauthorizedException('Sesi tidak ditemukan, silakan login');

    let payload: AccessTokenPayload;
    try {
      payload = await this.jwtService.verifyAsync<AccessTokenPayload>(token, {
        secret: this.configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Sesi tidak valid atau telah berakhir');
    }
    if (payload.type !== 'access') throw new UnauthorizedException('Jenis token tidak valid');

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, name: true, role: true, isActive: true },
    });
    if (!user || !user.isActive) throw new UnauthorizedException('Akun tidak aktif atau telah dihapus');

    request.user = { id: user.id, email: user.email, name: user.name, role: user.role };
    return true;
  }
}
