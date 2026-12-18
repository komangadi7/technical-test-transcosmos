import { Role } from '@prisma/client';
import request from 'supertest';
import {
  cleanupTestUsers,
  createTestApp,
  createTestUser,
  loginAgent,
  type TestAgent,
  type TestContext,
  type TestUser,
} from './utils/test-db';

const RUN = Date.now().toString(36);
const ADMIN_EVENTS_QUERY = `?eventName=page.viewed&from=${encodeURIComponent(
  new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
)}`;

describe('Events (e2e)', () => {
  let ctx: TestContext;
  let adminUser: TestUser;
  let memberUser: TestUser;
  let admin: TestAgent;
  let member: TestAgent;

  beforeAll(async () => {
    ctx = await createTestApp();
    adminUser = await createTestUser(ctx.prisma, 'events-admin', Role.ADMIN);
    memberUser = await createTestUser(ctx.prisma, 'events-member', Role.MEMBER);
    admin = await loginAgent(ctx.server, adminUser.email);
    member = await loginAgent(ctx.server, memberUser.email);
  });

  afterAll(async () => {
    await ctx.eventModel.deleteMany({ 'properties.run': RUN });
    await cleanupTestUsers(ctx.prisma, ctx.eventModel, [adminUser.id, memberUser.id]);
    await ctx.app.close();
  });

  describe('POST /api/events', () => {
    const singleEventId = crypto.randomUUID();

    it('menyimpan single event dan mengembalikan 202 accepted', async () => {
      const res = await member
        .post('/api/events')
        .send({
          eventId: singleEventId,
          eventName: 'page.viewed',
          properties: { page: 'dashboard', run: RUN },
          path: '/dashboard',
        })
        .expect(202);

      expect(res.body).toEqual({ accepted: 1, duplicates: 0, rejected: [] });

      const stored = await ctx.eventModel.findOne({ eventId: singleEventId }).lean();
      expect(stored).toMatchObject({
        eventId: singleEventId,
        eventName: 'page.viewed',
        userId: memberUser.id,
        path: '/dashboard',
      });
      expect(stored?.properties).toMatchObject({ page: 'dashboard', run: RUN });
      expect(stored?.occurredAt).toBeInstanceOf(Date);
      expect(stored?.receivedAt).toBeInstanceOf(Date);
      expect(stored?.ipHash).toMatch(/^[0-9a-f]{64}$/);
    });

    it('idempoten: eventId yang sama tidak menambah dokumen', async () => {
      const res = await member
        .post('/api/events')
        .send({ eventId: singleEventId, eventName: 'page.viewed', properties: { page: 'dashboard', run: RUN } })
        .expect(202);

      expect(res.body).toEqual({ accepted: 0, duplicates: 1, rejected: [] });
      expect(await ctx.eventModel.countDocuments({ eventId: singleEventId })).toBe(1);
    });

    it('occurredAt di masa depan di-clamp ke waktu server', async () => {
      const eventId = crypto.randomUUID();
      const future = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

      await member
        .post('/api/events')
        .send({ eventId, eventName: 'task.searched', occurredAt: future, properties: { run: RUN } })
        .expect(202);

      const stored = await ctx.eventModel.findOne({ eventId }).lean();
      expect(stored).not.toBeNull();
      expect((stored?.occurredAt as Date).getTime()).toBeLessThanOrEqual(
        (stored?.receivedAt as Date).getTime(),
      );
    });

    it('userId tidak bisa dipalsukan lewat body (field asing ditolak 400)', async () => {
      const eventId = crypto.randomUUID();
      await member
        .post('/api/events')
        .send({ eventId, eventName: 'auth.logged_in', userId: adminUser.id, properties: { run: RUN } })
        .expect(400);

      // Tidak ada dokumen yang tersimpan untuk request yang ditolak.
      expect(await ctx.eventModel.countDocuments({ eventId })).toBe(0);
      // userId pada event yang valid selalu berasal dari sesi (lihat test pertama).
      const stored = await ctx.eventModel.findOne({ eventId: singleEventId }).lean();
      expect(stored?.userId).toBe(memberUser.id);
    });

    it('nama event di luar whitelist ditolak 400 (single)', async () => {
      const res = await member.post('/api/events').send({ eventName: 'evil.hacked' }).expect(400);
      expect(JSON.stringify(res.body.message)).toContain('eventName tidak dikenal');
    });

    it('batch: item valid disimpan, item di luar whitelist masuk rejected', async () => {
      const res = await member
        .post('/api/events')
        .send({
          events: [
            { eventName: 'task.list_viewed', properties: { page: 1, run: RUN } },
            { eventName: 'task.created', properties: { taskId: 'abc', run: RUN } },
            { eventName: 'tidak.terdaftar', properties: { run: RUN } },
          ],
        })
        .expect(202);

      expect(res.body.accepted).toBe(2);
      expect(res.body.duplicates).toBe(0);
      expect(res.body.rejected).toEqual([
        { eventName: 'tidak.terdaftar', reason: 'eventName tidak ada di whitelist' },
      ]);

      const saved = await ctx.eventModel.countDocuments({ userId: memberUser.id, 'properties.run': RUN });
      expect(saved).toBeGreaterThanOrEqual(2);
      expect(await ctx.eventModel.countDocuments({ eventName: 'tidak.terdaftar' })).toBe(0);
    });

    it('batch lebih dari 50 item dan body tanpa eventName/events ditolak 400', async () => {
      const tooMany = Array.from({ length: 51 }, () => ({ eventName: 'page.viewed' }));
      await member.post('/api/events').send({ events: tooMany }).expect(400);
      await member.post('/api/events').send({}).expect(400);
      await member.post('/api/events').send({ events: [] }).expect(400);
    });

    it('tanpa sesi → 401', async () => {
      await request(ctx.server).post('/api/events').send({ eventName: 'page.viewed' }).expect(401);
    });
  });

  describe('GET /api/events & /api/events/stats', () => {
    it('ADMIN dapat mereview event dengan filter eventName + from', async () => {
      const res = await admin.get(`/api/events${ADMIN_EVENTS_QUERY}`).expect(200);

      expect(res.body.meta.total).toBeGreaterThanOrEqual(1);
      expect(res.body.data.every((e: { eventName: string }) => e.eventName === 'page.viewed')).toBe(true);
      expect(res.body.data[0]).toMatchObject({ eventName: 'page.viewed', userId: memberUser.id });
      expect(res.body.data[0]).toHaveProperty('receivedAt');
    });

    it('non-ADMIN ditolak 403, tanpa sesi 401', async () => {
      await member.get('/api/events').expect(403);
      await member.get('/api/events/stats').expect(403);
      await request(ctx.server).get('/api/events').expect(401);
    });

    it('filter dari query tervalidasi (eventName asing → 400)', async () => {
      await admin.get('/api/events?eventName=bukan.event').expect(400);
      await admin.get('/api/events?userId=bukan-uuid').expect(400);
    });

    it('stats mengembalikan total, uniqueUsers, byName, dan byDay', async () => {
      const res = await admin.get('/api/events/stats').expect(200);
      const stats = res.body.data;

      expect(stats.total).toBeGreaterThanOrEqual(4);
      expect(stats.uniqueUsers).toBeGreaterThanOrEqual(1);
      expect(stats.byName.map((row: { eventName: string }) => row.eventName)).toEqual(
        expect.arrayContaining(['page.viewed', 'task.list_viewed', 'task.created']),
      );
      expect(stats.byDay.length).toBeGreaterThanOrEqual(1);
      expect(stats.byDay[0]).toMatchObject({ date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) });
    });
  });
});
