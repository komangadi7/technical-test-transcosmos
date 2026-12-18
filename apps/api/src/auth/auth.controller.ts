import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  accessCookieOptions,
  clearCookieOptions,
  refreshCookieOptions,
} from '../common/utils/cookies';
import { AuthService } from './auth.service';
import type { AuthTokens } from './auth.types';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import type { PublicUser } from '../users/user.mapper';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly configService: ConfigService,
  ) {}

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('register')
  @ApiOperation({ summary: 'Daftar akun baru (role MEMBER) dan langsung membuat sesi' })
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: PublicUser }> {
    const { user, tokens } = await this.authService.register(dto);
    this.setAuthCookies(res, tokens);
    return { user };
  }

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('login')
  @ApiOperation({ summary: 'Login dan set cookie access + refresh token' })
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: PublicUser }> {
    const { user, tokens } = await this.authService.login(dto);
    this.setAuthCookies(res, tokens);
    return { user };
  }

  @Public()
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  @ApiOperation({ summary: 'Rotasi refresh token (baca cookie refresh_token) dan terbitkan access token baru' })
  async refresh(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: PublicUser }> {
    try {
      const { user, tokens } = await this.authService.refresh(req.cookies?.[REFRESH_TOKEN_COOKIE]);
      this.setAuthCookies(res, tokens);
      return { user };
    } catch (error) {
      this.clearAuthCookies(res);
      throw error;
    }
  }

  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth(ACCESS_TOKEN_COOKIE)
  @Post('logout')
  @ApiOperation({ summary: 'Cabut refresh token dan hapus cookie sesi' })
  async logout(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ success: boolean }> {
    await this.authService.logout(req.cookies?.[REFRESH_TOKEN_COOKIE]);
    this.clearAuthCookies(res);
    return { success: true };
  }

  @Get('me')
  @ApiCookieAuth(ACCESS_TOKEN_COOKIE)
  @ApiOperation({ summary: 'Profil user yang sedang login' })
  async me(@CurrentUser() user: AuthenticatedUser): Promise<{ user: PublicUser }> {
    return { user: await this.authService.me(user.id) };
  }

  private get cookieSecure(): boolean {
    return this.configService.get<string>('COOKIE_SECURE', 'false') === 'true';
  }

  private setAuthCookies(res: Response, tokens: AuthTokens): void {
    res.cookie(
      ACCESS_TOKEN_COOKIE,
      tokens.accessToken,
      accessCookieOptions(this.cookieSecure, tokens.accessMaxAgeMs),
    );
    res.cookie(
      REFRESH_TOKEN_COOKIE,
      tokens.refreshToken,
      refreshCookieOptions(this.cookieSecure, tokens.refreshMaxAgeMs),
    );
  }

  private clearAuthCookies(res: Response): void {
    res.clearCookie(ACCESS_TOKEN_COOKIE, clearCookieOptions(this.cookieSecure, '/'));
    res.clearCookie(REFRESH_TOKEN_COOKIE, clearCookieOptions(this.cookieSecure, '/api/auth'));
  }
}
