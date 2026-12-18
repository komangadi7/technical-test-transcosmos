#!/usr/bin/env node
/**
 * Verifikasi event tracking end-to-end terhadap API yang sedang berjalan.
 *
 * Cakupan:
 *  1. Login admin (cookie httpOnly) dan cek /auth/me
 *  2. Ingest single event → accepted 1
 *  3. Kirim ulang eventId yang sama → duplicates 1 (idempotensi)
 *  4. Nama event di luar whitelist → 400
 *  5. Batch (valid + invalid) → accepted 3, rejected 1
 *  6. Baca ulang lewat GET /events dan GET /events/stats (review admin)
 *  7. Query langsung ke MongoDB collection `events` (bila mongoose tersedia)
 *
 * Pemakaian:
 *   pnpm verify:events
 *   API_URL=http://localhost:4000/api ADMIN_EMAIL=admin@taskplatform.test ADMIN_PASSWORD=Password123! pnpm verify:events
 *
 * Prasyarat: API berjalan dan MongoDB aktif.
 */
import crypto from 'node:crypto';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const API_URL = (process.env.API_URL ?? 'http://localhost:4000/api').replace(/\/+$/, '');
const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@taskplatform.test';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'Password123!';
const MONGO_URI = process.env.MONGO_URI ?? 'mongodb://localhost:27018/task_platform_events';

const RUN_ID = `${Date.now().toString(36)}-${crypto.randomBytes(3).toString('hex')}`;
const jar = new Map();
const results = [];

const storeCookies = (response) => {
  const raw = typeof response.headers.getSetCookie === 'function' ? response.headers.getSetCookie() : [];
  for (const cookie of raw) {
    const [pair] = cookie.split(';');
    const index = pair.indexOf('=');
    const name = pair.slice(0, index);
    const value = pair.slice(index + 1);
    if (!value) jar.delete(name);
    else jar.set(name, value);
  }
};

const call = async (method, route, body) => {
  const headers = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (jar.size > 0) headers.cookie = [...jar.entries()].map(([name, value]) => `${name}=${value}`).join('; ');

  const response = await fetch(`${API_URL}${route}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  storeCookies(response);

  const text = await response.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: response.status, json };
};

const check = (label, condition, detail = '') => {
  const ok = Boolean(condition);
  results.push({ label, ok });
  console.log(`${ok ? '  PASS' : '  FAIL'} ${label}${detail ? ` — ${detail}` : ''}`);
  return ok;
};

/** Query langsung ke MongoDB memakai mongoose milik apps/api (opsional). */
const checkMongoDirectly = async () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const requireFromApi = createRequire(path.join(root, 'apps', 'api', 'package.json'));
  const { default: mongoose } = await import(pathToFileURL(requireFromApi.resolve('mongoose')).href);

  await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 });
  try {
    const collection = mongoose.connection.db.collection('events');
    const docs = await collection.find({ 'properties.verifyRun': RUN_ID }).toArray();
    return { count: docs.length, docs };
  } finally {
    await mongoose.disconnect();
  }
};

const main = async () => {
  console.log(`\nVerifikasi event tracking → ${API_URL} (run ${RUN_ID})\n`);

  // 1. Login admin
  const login = await call('POST', '/auth/login', { email: ADMIN_EMAIL, password: ADMIN_PASSWORD });
  check('Login admin', login.status === 200, `status ${login.status}`);
  const me = await call('GET', '/auth/me');
  check('GET /auth/me memakai cookie sesi', me.status === 200 && me.json?.user?.email === ADMIN_EMAIL);

  // 2. Single event + idempotensi
  const singleEventId = crypto.randomUUID();
  const single = await call('POST', '/events', {
    eventId: singleEventId,
    eventName: 'page.viewed',
    properties: { page: 'verify-events', verifyRun: RUN_ID },
    path: '/verify-events',
  });
  check(
    'POST /events single → 202 accepted 1',
    single.status === 202 && single.json?.accepted === 1,
    JSON.stringify(single.json),
  );

  const duplicate = await call('POST', '/events', {
    eventId: singleEventId,
    eventName: 'page.viewed',
    properties: { page: 'verify-events', verifyRun: RUN_ID },
  });
  check(
    'POST /events eventId sama → duplicates 1',
    duplicate.status === 202 && duplicate.json?.duplicates === 1 && duplicate.json?.accepted === 0,
    JSON.stringify(duplicate.json),
  );

  // 3. Nama event di luar whitelist
  const invalid = await call('POST', '/events', { eventName: 'verify.tidak_ada' });
  check('POST /events nama asing → 400', invalid.status === 400, `status ${invalid.status}`);

  // 4. Batch: 3 valid + 1 invalid
  const batch = await call('POST', '/events', {
    events: [
      { eventName: 'task.searched', properties: { query: 'BBCA', verifyRun: RUN_ID } },
      { eventName: 'task.list_viewed', properties: { page: 1, verifyRun: RUN_ID } },
      { eventName: 'comment.created', properties: { taskId: 'verify', verifyRun: RUN_ID } },
      { eventName: 'verify.tidak_ada', properties: { verifyRun: RUN_ID } },
    ],
  });
  check(
    'POST /events batch → accepted 3, rejected 1',
    batch.status === 202 && batch.json?.accepted === 3 && batch.json?.rejected?.length === 1,
    JSON.stringify(batch.json),
  );

  // 5. Review lewat API
  const list = await call('GET', '/events?eventName=page.viewed&limit=50');
  const found = Array.isArray(list.json?.data) && list.json.data.some((event) => event.eventId === singleEventId);
  check('GET /events memuat event yang baru dikirim', list.status === 200 && found, `total ${list.json?.meta?.total}`);

  const stats = await call('GET', '/events/stats');
  const pageViewed = stats.json?.data?.byName?.find((row) => row.eventName === 'page.viewed');
  check(
    'GET /events/stats menghitung event page.viewed',
    stats.status === 200 && Number(pageViewed?.count) >= 1,
    JSON.stringify(stats.json?.data?.byName ?? []),
  );

  // 6. Query langsung MongoDB
  try {
    const mongo = await checkMongoDirectly();
    check('MongoDB langsung: 4 dokumen dengan properties.verifyRun', mongo.count === 4, `ditemukan ${mongo.count}`);
    const stored = mongo.docs.find((doc) => doc.eventId === singleEventId);
    check(
      'MongoDB langsung: event single tersimpan lengkap',
      Boolean(stored) && stored.eventName === 'page.viewed' && Boolean(stored.userId) && stored.receivedAt instanceof Date,
    );
  } catch (error) {
    console.log(`  SKIP  Query MongoDB langsung — ${error instanceof Error ? error.message : String(error)}`);
  }

  const failed = results.filter((result) => !result.ok);
  console.log(`\n${results.length - failed.length}/${results.length} cek lulus.`);
  if (failed.length > 0) {
    console.log('Cek gagal:', failed.map((result) => result.label).join('; '));
    process.exitCode = 1;
  }
};

main().catch((error) => {
  console.error('\nVerifikasi gagal:', error instanceof Error ? error.message : error);
  console.error('Pastikan API berjalan (pnpm dev / pnpm --filter @task-platform/api start) dan MongoDB aktif.');
  process.exitCode = 1;
});
