import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import cookieParser from 'cookie-parser';
import type { Model } from 'mongoose';
import type { Server } from 'node:http';
import request from 'supertest';
import { AppModule } from '../../src/app.module';
import { Event } from '../../src/events/schemas/event.schema';
import { PrismaService } from '../../src/prisma/prisma.service';

/** Password semua user yang dibuat test (akun demo seed memakai password yang sama). */
export const TEST_PASSWORD = 'Password123!';

/** Hash cepat khusus test (bcrypt rounds rendah) — produksi memakai 10 rounds. */
const TEST_BCRYPT_ROUNDS = 4;

export interface TestContext {
  app: INestApplication;
  prisma: PrismaService;
  eventModel: Model<Event>;
  server: Server;
}

export interface TestUser {
  id: string;
  email: string;
  role: Role;
}

export type TestAgent = ReturnType<typeof request.agent>;

/**
 * Boot AppModule lengkap (guard, filter, Prisma, Mongoose) dengan konfigurasi yang sama
 * seperti main.ts, lalu arahkan ke database pengembangan yang sedang berjalan.
 * Data test memakai email unik berakhiran `@e2e.taskplatform.test` dan dibersihkan di afterAll.
 */
export async function createTestApp(): Promise<TestContext> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();

  app.setGlobalPrefix('api');
  app.use(cookieParser());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  await app.init();

  return {
    app,
    prisma: app.get(PrismaService),
    eventModel: app.get<Model<Event>>(getModelToken(Event.name)),
    server: app.getHttpServer() as Server,
  };
}

export const uniqueEmail = (label: string): string =>
  `${label}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}@e2e.taskplatform.test`;

export async function createTestUser(
  prisma: PrismaService,
  label: string,
  role: Role,
): Promise<TestUser> {
  const email = uniqueEmail(label);
  const passwordHash = await bcrypt.hash(TEST_PASSWORD, TEST_BCRYPT_ROUNDS);
  const user = await prisma.user.create({
    data: { email, name: `E2E ${label}`, passwordHash, role },
    select: { id: true, email: true, role: true },
  });
  return user;
}

/** Login lewat API dan kembalikan supertest agent yang menyimpan cookie. */
export async function loginAgent(server: Server, email: string): Promise<TestAgent> {
  const agent = request.agent(server);
  await agent.post('/api/auth/login').send({ email, password: TEST_PASSWORD }).expect(200);
  return agent;
}

/** Baca nilai cookie tertentu dari response (string kosong bila tidak ada). */
export const readCookie = (res: request.Response, name: string): string => {
  const raw = (res.headers['set-cookie'] as unknown) as string[] | undefined;
  const entry = (raw ?? []).find((cookie) => cookie.startsWith(`${name}=`));
  if (!entry) return '';
  return decodeURIComponent(entry.split(';')[0].slice(name.length + 1));
};

/**
 * Bersihkan data milik user test: komentar → task → refresh token → user → event.
 * Urutan penting karena FK constraint di PostgreSQL.
 */
export async function cleanupTestUsers(
  prisma: PrismaService,
  eventModel: Model<Event>,
  userIds: string[],
): Promise<void> {
  if (userIds.length === 0) return;
  await prisma.comment.deleteMany({
    where: { OR: [{ authorId: { in: userIds } }, { task: { createdById: { in: userIds } } }] },
  });
  await prisma.task.deleteMany({ where: { createdById: { in: userIds } } });
  await prisma.refreshToken.deleteMany({ where: { userId: { in: userIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  await eventModel.deleteMany({ userId: { $in: userIds } });
}
