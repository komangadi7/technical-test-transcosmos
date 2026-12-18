import request from 'supertest';
import {
  cleanupTestUsers,
  createTestApp,
  readCookie,
  TEST_PASSWORD,
  uniqueEmail,
  type TestContext,
} from './utils/test-db';

const EMAIL = uniqueEmail('auth');

const setCookiesOf = (res: request.Response): string[] =>
  ((res.headers['set-cookie'] as unknown) as string[] | undefined) ?? [];

describe('Auth (e2e)', () => {
  let ctx: TestContext;
  const createdUserIds: string[] = [];

  beforeAll(async () => {
    ctx = await createTestApp();
  });

  afterAll(async () => {
    await cleanupTestUsers(ctx.prisma, ctx.eventModel, createdUserIds);
    await ctx.app.close();
  });

  describe('POST /api/auth/register', () => {
    it('mendaftarkan user baru dengan role MEMBER dan men-set cookie httpOnly', async () => {
      const res = await request(ctx.server)
        .post('/api/auth/register')
        .send({ email: EMAIL, name: 'Auth E2E', password: TEST_PASSWORD })
        .expect(201);

      createdUserIds.push(res.body.user.id);

      expect(res.body.user).toMatchObject({ email: EMAIL, name: 'Auth E2E', role: 'MEMBER' });
      expect(res.body.user).not.toHaveProperty('passwordHash');

      const joined = setCookiesOf(res).join(' | ');
      expect(joined).toContain('access_token=');
      expect(joined).toContain('refresh_token=');
      expect(joined).toContain('HttpOnly');
      expect(joined).toMatch(/SameSite=Lax/i);
    });

    it('menolak email duplikat dengan 409', async () => {
      const res = await request(ctx.server)
        .post('/api/auth/register')
        .send({ email: EMAIL, name: 'Duplikat', password: TEST_PASSWORD })
        .expect(409);
      expect(res.body).toMatchObject({ statusCode: 409, path: '/api/auth/register' });
    });

    it('menolak password lemah dan field asing dengan 400', async () => {
      await request(ctx.server)
        .post('/api/auth/register')
        .send({ email: uniqueEmail('lemah'), name: 'Lemah', password: 'lemah' })
        .expect(400);

      await request(ctx.server)
        .post('/api/auth/register')
        .send({ email: uniqueEmail('asing'), name: 'Asing', password: TEST_PASSWORD, role: 'ADMIN' })
        .expect(400);
    });
  });

  describe('POST /api/auth/login', () => {
    it('login berhasil men-set cookie dan /auth/me mengembalikan user', async () => {
      const agent = request.agent(ctx.server);
      const login = await agent
        .post('/api/auth/login')
        .send({ email: EMAIL, password: TEST_PASSWORD })
        .expect(200);

      expect(login.body.user).toMatchObject({ email: EMAIL, role: 'MEMBER' });
      expect(readCookie(login, 'access_token')).not.toBe('');
      expect(readCookie(login, 'refresh_token')).not.toBe('');

      const me = await agent.get('/api/auth/me').expect(200);
      expect(me.body.user.email).toBe(EMAIL);
    });

    it('access token juga diterima lewat header Authorization: Bearer', async () => {
      const login = await request(ctx.server)
        .post('/api/auth/login')
        .send({ email: EMAIL, password: TEST_PASSWORD })
        .expect(200);
      const accessToken = readCookie(login, 'access_token');

      const me = await request(ctx.server)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(200);
      expect(me.body.user.email).toBe(EMAIL);
    });

    it('password salah → 401', async () => {
      await request(ctx.server)
        .post('/api/auth/login')
        .send({ email: EMAIL, password: 'Password-salah1' })
        .expect(401);
    });

    it('/auth/me tanpa cookie → 401 dengan format error konsisten', async () => {
      const res = await request(ctx.server).get('/api/auth/me').expect(401);
      expect(res.body).toMatchObject({ statusCode: 401, path: '/api/auth/me' });
      expect(typeof res.body.message).toBe('string');
      expect(typeof res.body.timestamp).toBe('string');
    });
  });

  describe('rotasi refresh token, logout & penonaktifan akun', () => {
    it('refresh menerbitkan token baru, token lama ditolak, logout mencabut sesi', async () => {
      const agent = request.agent(ctx.server);
      const login = await agent
        .post('/api/auth/login')
        .send({ email: EMAIL, password: TEST_PASSWORD })
        .expect(200);
      const refreshBefore = readCookie(login, 'refresh_token');

      const refreshed = await agent.post('/api/auth/refresh').expect(200);
      const refreshAfter = readCookie(refreshed, 'refresh_token');
      expect(refreshAfter).not.toBe('');
      expect(refreshAfter).not.toBe(refreshBefore);
      expect(refreshed.body.user.email).toBe(EMAIL);

      // Refresh token lama sudah dicabut (reuse detection) → 401.
      await request(ctx.server)
        .post('/api/auth/refresh')
        .set('Cookie', `refresh_token=${refreshBefore}`)
        .expect(401);

      await agent.get('/api/auth/me').expect(200);
      await agent.post('/api/auth/logout').expect(200);

      // Setelah logout: cookie dihapus dan refresh token hasil rotasi dicabut.
      await agent.get('/api/auth/me').expect(401);
      await request(ctx.server)
        .post('/api/auth/refresh')
        .set('Cookie', `refresh_token=${refreshAfter}`)
        .expect(401);
    });

    it('menonaktifkan akun lewat PATCH /users/:id langsung memblokir sesi yang masih hidup', async () => {
      const admin = await request(ctx.server)
        .post('/api/auth/login')
        .send({ email: 'admin@taskplatform.test', password: TEST_PASSWORD })
        .expect(200);
      expect(admin.body.user.role).toBe('ADMIN');
      const adminToken = readCookie(admin, 'access_token');

      const target = await request(ctx.server)
        .post('/api/auth/register')
        .send({ email: uniqueEmail('nonaktif'), name: 'Akan Nonaktif', password: TEST_PASSWORD })
        .expect(201);
      createdUserIds.push(target.body.user.id);

      const targetAgent = request.agent(ctx.server);
      await targetAgent
        .post('/api/auth/login')
        .send({ email: target.body.user.email, password: TEST_PASSWORD })
        .expect(200);
      await targetAgent.get('/api/auth/me').expect(200);

      await request(ctx.server)
        .patch(`/api/users/${target.body.user.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ isActive: false })
        .expect(200);

      // Access token yang belum kedaluwarsa pun langsung ditolak (guard memuat user dari DB).
      await targetAgent.get('/api/auth/me').expect(401);
    });
  });
});
