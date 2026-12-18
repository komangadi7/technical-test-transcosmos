import { ConflictException, UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma, Role, type User } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { createHash } from 'node:crypto';
import type { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';
import type { AccessTokenPayload } from './auth.types';

const ACCESS_SECRET = 'unit-test-access-secret-16chars';
const REFRESH_SECRET = 'unit-test-refresh-secret-16chars';
const PASSWORD = 'Password123!';

const sha256 = (value: string): string => createHash('sha256').update(value).digest('hex');

const makeUser = (overrides: Partial<User> = {}): User => ({
  id: 'user-1',
  email: 'user@taskplatform.test',
  name: 'User Test',
  passwordHash: bcrypt.hashSync(PASSWORD, 4),
  role: Role.MEMBER,
  isActive: true,
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  ...overrides,
});

describe('AuthService', () => {
  let service: AuthService;
  let jwt: JwtService;
  let prisma: {
    user: { findUnique: jest.Mock; create: jest.Mock };
    refreshToken: { create: jest.Mock; findUnique: jest.Mock; update: jest.Mock; updateMany: jest.Mock };
  };

  beforeEach(() => {
    prisma = {
      user: { findUnique: jest.fn(), create: jest.fn() },
      refreshToken: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
    };
    jwt = new JwtService();
    const ttl: Record<string, string> = { JWT_ACCESS_TTL: '15m', JWT_REFRESH_TTL: '7d' };
    const config = {
      get: (key: string, defaultValue?: string) => ttl[key] ?? defaultValue,
      getOrThrow: (key: string) => {
        if (key === 'JWT_ACCESS_SECRET') return ACCESS_SECRET;
        if (key === 'JWT_REFRESH_SECRET') return REFRESH_SECRET;
        throw new Error(`env tidak dikenal: ${key}`);
      },
    } as unknown as ConfigService;
    service = new AuthService(prisma as unknown as PrismaService, jwt, config);
  });

  describe('register', () => {
    it('menyimpan hash password (bukan plaintext) dan menerbitkan token', async () => {
      const user = makeUser({ email: 'baru@taskplatform.test' });
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue(user);

      const result = await service.register({ email: user.email, name: user.name, password: PASSWORD });

      const createArg = prisma.user.create.mock.calls[0][0];
      expect(createArg.data.passwordHash).not.toBe(PASSWORD);
      expect(bcrypt.compareSync(PASSWORD, createArg.data.passwordHash)).toBe(true);
      expect(result.user).not.toHaveProperty('passwordHash');
      expect(result.user.email).toBe(user.email);
      expect(result.tokens.accessToken).toBeTruthy();
      expect(result.tokens.refreshToken).toBeTruthy();
    });

    it('menyimpan hash refresh token (sha256), bukan token aslinya', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue(makeUser());

      const { tokens } = await service.register({ email: 'a@b.test', name: 'A', password: PASSWORD });

      const stored = prisma.refreshToken.create.mock.calls[0][0].data;
      expect(stored.tokenHash).toBe(sha256(tokens.refreshToken));
      expect(stored.tokenHash).not.toBe(tokens.refreshToken);
      expect(stored.expiresAt.getTime()).toBeGreaterThan(Date.now());
    });

    it('menolak email yang sudah terdaftar (409)', async () => {
      prisma.user.findUnique.mockResolvedValue(makeUser());
      await expect(
        service.register({ email: 'user@taskplatform.test', name: 'Dup', password: PASSWORD }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('race condition P2002 tetap dipetakan ke 409', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('unique', { code: 'P2002', clientVersion: '6.19.3' }),
      );
      await expect(
        service.register({ email: 'race@taskplatform.test', name: 'Race', password: PASSWORD }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('login', () => {
    it('menolak password salah', async () => {
      prisma.user.findUnique.mockResolvedValue(makeUser());
      await expect(
        service.login({ email: 'user@taskplatform.test', password: 'Password-salah1' }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('menolak email yang tidak terdaftar', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      await expect(
        service.login({ email: 'tidak-ada@taskplatform.test', password: PASSWORD }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('menolak akun nonaktif', async () => {
      prisma.user.findUnique.mockResolvedValue(makeUser({ isActive: false }));
      await expect(
        service.login({ email: 'user@taskplatform.test', password: PASSWORD }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('menerbitkan access token dengan klaim sub/role/type', async () => {
      prisma.user.findUnique.mockResolvedValue(makeUser({ role: Role.MANAGER }));
      const { tokens } = await service.login({ email: 'user@taskplatform.test', password: PASSWORD });

      const payload = await jwt.verifyAsync<AccessTokenPayload>(tokens.accessToken, { secret: ACCESS_SECRET });
      expect(payload).toMatchObject({ sub: 'user-1', role: Role.MANAGER, type: 'access' });
      expect(tokens.accessMaxAgeMs).toBe(900_000);
      expect(tokens.refreshMaxAgeMs).toBe(604_800_000);
    });
  });

  describe('refresh', () => {
    const issueRefreshToken = (): Promise<string> =>
      jwt.signAsync({ sub: 'user-1', jti: 'jti-1', type: 'refresh' }, { secret: REFRESH_SECRET, expiresIn: 60 });

    const storedRow = (refreshToken: string, overrides: Record<string, unknown> = {}) => ({
      id: 'rt-1',
      userId: 'user-1',
      tokenHash: sha256(refreshToken),
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      createdAt: new Date(),
      user: makeUser(),
      ...overrides,
    });

    it('merotasi token: mencabut token lama dan menerbitkan pasangan baru', async () => {
      const refreshToken = await issueRefreshToken();
      prisma.refreshToken.findUnique.mockResolvedValue(storedRow(refreshToken));

      const result = await service.refresh(refreshToken);

      expect(prisma.refreshToken.update).toHaveBeenCalledWith({
        where: { id: 'rt-1' },
        data: { revokedAt: expect.any(Date) },
      });
      expect(result.tokens.refreshToken).not.toBe(refreshToken);
      expect(prisma.refreshToken.create).toHaveBeenCalledTimes(1);
    });

    it('menolak token yang sudah dicabut (reuse) dan token kedaluwarsa', async () => {
      const refreshToken = await issueRefreshToken();

      prisma.refreshToken.findUnique.mockResolvedValue(storedRow(refreshToken, { revokedAt: new Date() }));
      await expect(service.refresh(refreshToken)).rejects.toBeInstanceOf(UnauthorizedException);

      prisma.refreshToken.findUnique.mockResolvedValue(
        storedRow(refreshToken, { expiresAt: new Date(Date.now() - 1_000) }),
      );
      await expect(service.refresh(refreshToken)).rejects.toBeInstanceOf(UnauthorizedException);

      prisma.refreshToken.findUnique.mockResolvedValue(null);
      await expect(service.refresh(refreshToken)).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('menolak refresh token kosong, palsu, atau bertipe access', async () => {
      await expect(service.refresh(undefined)).rejects.toBeInstanceOf(UnauthorizedException);
      await expect(service.refresh('bukan-jwt')).rejects.toBeInstanceOf(UnauthorizedException);

      const accessToken = await jwt.signAsync(
        { sub: 'user-1', email: 'user@taskplatform.test', role: Role.MEMBER, type: 'access' },
        { secret: ACCESS_SECRET, expiresIn: 60 },
      );
      await expect(service.refresh(accessToken)).rejects.toBeInstanceOf(UnauthorizedException);
    });
  });

  describe('logout', () => {
    it('mencabut refresh token berdasarkan hash-nya', async () => {
      await service.logout('token-refresh');
      expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
        where: { tokenHash: sha256('token-refresh'), revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });

    it('tanpa refresh token → tidak menyentuh database', async () => {
      await service.logout(undefined);
      expect(prisma.refreshToken.updateMany).not.toHaveBeenCalled();
    });
  });
});
