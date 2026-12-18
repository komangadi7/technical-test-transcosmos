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

describe('Tasks & Comments (e2e)', () => {
  let ctx: TestContext;
  let adminUser: TestUser;
  let managerUser: TestUser;
  let memberUser: TestUser;
  let member2User: TestUser;
  let admin: TestAgent;
  let manager: TestAgent;
  let member: TestAgent;
  let member2: TestAgent;

  const createdTaskIds: string[] = [];
  let baseTaskId = '';

  const trackTask = (res: request.Response): string => {
    const id = res.body.data.id as string;
    createdTaskIds.push(id);
    return id;
  };

  beforeAll(async () => {
    ctx = await createTestApp();
    adminUser = await createTestUser(ctx.prisma, 'admin', Role.ADMIN);
    managerUser = await createTestUser(ctx.prisma, 'manager', Role.MANAGER);
    memberUser = await createTestUser(ctx.prisma, 'member', Role.MEMBER);
    member2User = await createTestUser(ctx.prisma, 'member2', Role.MEMBER);

    admin = await loginAgent(ctx.server, adminUser.email);
    manager = await loginAgent(ctx.server, managerUser.email);
    member = await loginAgent(ctx.server, memberUser.email);
    member2 = await loginAgent(ctx.server, member2User.email);

    const base = await member
      .post('/api/tasks')
      .send({ title: `Base task ${RUN}`, description: 'task dasar untuk e2e komentar', priority: 'HIGH' })
      .expect(201);
    baseTaskId = trackTask(base);
  });

  afterAll(async () => {
    await ctx.prisma.comment.deleteMany({ where: { taskId: { in: createdTaskIds } } });
    await ctx.prisma.task.deleteMany({ where: { id: { in: createdTaskIds } } });
    await cleanupTestUsers(ctx.prisma, ctx.eventModel, [
      adminUser.id,
      managerUser.id,
      memberUser.id,
      member2User.id,
    ]);
    await ctx.app.close();
  });

  describe('POST /api/tasks', () => {
    it('member membuat task → 201, default TODO/MEDIUM, createdBy dirinya, commentCount 0', async () => {
      const res = await member.post('/api/tasks').send({ title: `Task baru ${RUN}` }).expect(201);
      trackTask(res);

      expect(res.body.data).toMatchObject({
        title: `Task baru ${RUN}`,
        status: 'TODO',
        priority: 'MEDIUM',
        assignee: null,
        commentCount: 0,
        deletedAt: null,
      });
      expect(res.body.data.createdBy).toMatchObject({ id: memberUser.id, email: memberUser.email });
    });

    it('validasi: judul terlalu pendek, field asing, assignee bukan UUID → 400', async () => {
      await member.post('/api/tasks').send({ title: 'ab' }).expect(400);
      await member.post('/api/tasks').send({ title: 'Judul valid', hacker: true }).expect(400);
      await member.post('/api/tasks').send({ title: 'Judul valid', assigneeId: 'bukan-uuid' }).expect(400);
      await member.post('/api/tasks').send({ title: 'Judul valid', status: 'NGAWUR' }).expect(400);
    });

    it('assignee yang tidak ada → 400', async () => {
      await member
        .post('/api/tasks')
        .send({ title: 'Assignee palsu', assigneeId: '00000000-0000-4000-8000-00000000ffff' })
        .expect(400);
    });
  });

  describe('GET /api/tasks', () => {
    it('search menemukan task dari potongan judul (case-insensitive)', async () => {
      const res = await member.get(`/api/tasks?search=base TASK ${RUN}`).expect(200);
      expect(res.body.data.map((t: { id: string }) => t.id)).toContain(baseTaskId);
      expect(res.body.meta.total).toBeGreaterThanOrEqual(1);
    });

    it('search juga mencakup description', async () => {
      const marker = `deskripsi-unik-${RUN}`;
      const created = await member
        .post('/api/tasks')
        .send({ title: `Task deskripsi ${RUN}`, description: `berisi ${marker} di dalamnya` })
        .expect(201);
      trackTask(created);

      const res = await member.get(`/api/tasks?search=${marker}`).expect(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].id).toBe(created.body.data.id);
    });

    it('filter status, priority, dan assigneeId=unassigned', async () => {
      const res = await member
        .get(`/api/tasks?search=${encodeURIComponent(`Task baru ${RUN}`)}&status=TODO&priority=MEDIUM&assigneeId=unassigned`)
        .expect(200);
      expect(res.body.data.length).toBe(1);
      expect(res.body.data[0].title).toBe(`Task baru ${RUN}`);

      const done = await member.get('/api/tasks?status=DONE&limit=1').expect(200);
      expect(done.body.data.every((t: { status: string }) => t.status === 'DONE')).toBe(true);
    });

    it('pagination membatasi jumlah data dan mengisi meta dengan benar', async () => {
      const first = await member.get(`/api/tasks?search=${encodeURIComponent(RUN)}&limit=1&page=1`).expect(200);
      expect(first.body.data).toHaveLength(1);
      expect(first.body.meta).toMatchObject({ page: 1, limit: 1, hasNextPage: true });
      expect(first.body.meta.total).toBeGreaterThanOrEqual(2);

      const second = await member.get(`/api/tasks?search=${encodeURIComponent(RUN)}&limit=1&page=2`).expect(200);
      expect(second.body.data[0].id).not.toBe(first.body.data[0].id);
      expect(second.body.meta.hasPreviousPage).toBe(true);
    });

    it('sort by dueDate ascending menempatkan dueDate paling awal di depan', async () => {
      const res = await member.get('/api/tasks?sortBy=dueDate&sortOrder=asc&limit=50').expect(200);
      const dates = res.body.data
        .map((t: { dueDate: string | null }) => (t.dueDate ? new Date(t.dueDate).getTime() : null))
        .filter((d: number | null): d is number => d !== null);
      expect(dates).toEqual([...dates].sort((a, b) => a - b));
    });

    it('limit di atas 100 ditolak 400', async () => {
      await member.get('/api/tasks?limit=101').expect(400);
    });
  });

  describe('PATCH /api/tasks/:id', () => {
    let taskId = '';

    beforeAll(async () => {
      const created = await member.post('/api/tasks').send({ title: `Untuk diubah ${RUN}` }).expect(201);
      taskId = trackTask(created);
    });

    it('member yang tidak terkait (bukan creator/assignee) → 403', async () => {
      await member2.patch(`/api/tasks/${taskId}`).send({ status: 'DONE' }).expect(403);
    });

    it('creator boleh mengubah judul dan status', async () => {
      const res = await member
        .patch(`/api/tasks/${taskId}`)
        .send({ title: `Sudah diubah ${RUN}`, status: 'IN_PROGRESS' })
        .expect(200);
      expect(res.body.data).toMatchObject({ title: `Sudah diubah ${RUN}`, status: 'IN_PROGRESS' });
    });

    it('MANAGER boleh meng-assign task siapa pun; assignee lalu boleh mengubah task', async () => {
      const assigned = await manager
        .patch(`/api/tasks/${taskId}`)
        .send({ assigneeId: member2User.id, priority: 'URGENT' })
        .expect(200);
      expect(assigned.body.data.assignee.id).toBe(member2User.id);

      const byAssignee = await member2.patch(`/api/tasks/${taskId}`).send({ status: 'IN_REVIEW' }).expect(200);
      expect(byAssignee.body.data.status).toBe('IN_REVIEW');
    });

    it('assigneeId: null melepas assignee, lalu member2 kembali 403', async () => {
      const unassigned = await member.patch(`/api/tasks/${taskId}`).send({ assigneeId: null }).expect(200);
      expect(unassigned.body.data.assignee).toBeNull();

      await member2.patch(`/api/tasks/${taskId}`).send({ status: 'DONE' }).expect(403);
    });

    it('ADMIN boleh mengubah task siapa pun', async () => {
      const res = await admin.patch(`/api/tasks/${taskId}`).send({ description: 'diubah admin' }).expect(200);
      expect(res.body.data.description).toBe('diubah admin');
    });

    it('validasi: body kosong, status tidak dikenal, dueDate tidak valid, id bukan UUID → 400', async () => {
      await member.patch(`/api/tasks/${taskId}`).send({}).expect(400);
      await member.patch(`/api/tasks/${taskId}`).send({ status: 'NGAWUR' }).expect(400);
      await member.patch(`/api/tasks/${taskId}`).send({ dueDate: 'bukan-tanggal' }).expect(400);
      await member.patch('/api/tasks/bukan-uuid').send({ title: 'Judul valid' }).expect(400);
    });
  });

  describe('DELETE /api/tasks/:id (soft delete)', () => {
    let taskId = '';

    beforeAll(async () => {
      const created = await member
        .post('/api/tasks')
        .send({ title: `Akan dihapus ${RUN}`, description: `hapus-${RUN}` })
        .expect(201);
      taskId = trackTask(created);
    });

    it('MEMBER tidak boleh menghapus (403), sekalipun task miliknya sendiri', async () => {
      await member.delete(`/api/tasks/${taskId}`).expect(403);
    });

    it('MANAGER menghapus → 200, detail jadi 404, dan hilang dari list', async () => {
      const res = await manager.delete(`/api/tasks/${taskId}`).expect(200);
      expect(res.body.data.id).toBe(taskId);
      expect(res.body.data.deletedAt).toEqual(expect.any(String));

      await member.get(`/api/tasks/${taskId}`).expect(404);
      await manager.delete(`/api/tasks/${taskId}`).expect(404);

      const list = await member.get(`/api/tasks?search=${encodeURIComponent(`Akan dihapus ${RUN}`)}`).expect(200);
      expect(list.body.data).toHaveLength(0);

      // Baris tetap ada di database (soft delete) dengan deletedAt terisi.
      const row = await ctx.prisma.task.findUnique({ where: { id: taskId } });
      expect(row?.deletedAt).toBeInstanceOf(Date);
    });
  });

  describe('Comments', () => {
    let commentId = '';

    it('user login boleh menambah komentar; author = user tersebut', async () => {
      const res = await member2
        .post(`/api/tasks/${baseTaskId}/comments`)
        .send({ body: 'Komentar pertama e2e' })
        .expect(201);
      commentId = res.body.data.id;
      expect(res.body.data).toMatchObject({ taskId: baseTaskId, body: 'Komentar pertama e2e' });
      expect(res.body.data.author).toMatchObject({ id: member2User.id, email: member2User.email });
    });

    it('detail task menghitung komentar aktif (commentCount)', async () => {
      const detail = await member.get(`/api/tasks/${baseTaskId}`).expect(200);
      expect(detail.body.data.commentCount).toBe(1);
    });

    it('list komentar urut lama → baru dan memuat author', async () => {
      await member.post(`/api/tasks/${baseTaskId}/comments`).send({ body: 'Komentar kedua e2e' }).expect(201);
      const res = await member.get(`/api/tasks/${baseTaskId}/comments`).expect(200);
      expect(res.body.data.map((c: { body: string }) => c.body)).toEqual([
        'Komentar pertama e2e',
        'Komentar kedua e2e',
      ]);
      expect(res.body.data[0].author.id).toBe(member2User.id);
    });

    it('edit komentar: hanya penulis atau ADMIN (MANAGER lain → 403)', async () => {
      await manager.patch(`/api/comments/${commentId}`).send({ body: 'Dibajak' }).expect(403);
      const edited = await member2
        .patch(`/api/comments/${commentId}`)
        .send({ body: 'Komentar pertama (diedit)' })
        .expect(200);
      expect(edited.body.data.body).toBe('Komentar pertama (diedit)');
    });

    it('hapus komentar: penulis atau ADMIN; setelah dihapus tidak muncul lagi dan commentCount turun', async () => {
      await manager.delete(`/api/comments/${commentId}`).expect(403);

      const second = await ctx.prisma.comment.findFirstOrThrow({
        where: { taskId: baseTaskId, body: 'Komentar kedua e2e' },
      });
      await admin.delete(`/api/comments/${second.id}`).expect(200);

      const list = await member.get(`/api/tasks/${baseTaskId}/comments`).expect(200);
      expect(list.body.data.map((c: { body: string }) => c.body)).toEqual(['Komentar pertama (diedit)']);

      const detail = await member.get(`/api/tasks/${baseTaskId}`).expect(200);
      expect(detail.body.data.commentCount).toBe(1);
    });

    it('validasi & 404: body kosong, task tidak ada, id bukan UUID', async () => {
      await member.post(`/api/tasks/${baseTaskId}/comments`).send({ body: '   ' }).expect(400);
      await member
        .post('/api/tasks/00000000-0000-4000-8000-00000000ffff/comments')
        .send({ body: 'untuk task yang tidak ada' })
        .expect(404);
      await member.get('/api/tasks/bukan-uuid/comments').expect(400);
      await member.delete('/api/comments/00000000-0000-4000-8000-00000000ffff').expect(404);
    });
  });
});