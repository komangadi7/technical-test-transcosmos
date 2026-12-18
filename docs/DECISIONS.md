# Design Decisions & Trade-offs

## 1. Pembagian SQL vs NoSQL

- **PostgreSQL (Prisma)** — `users`, `refresh_tokens`, `tasks`, `comments`: relasi ketat (FK), constraint unik,
  transaksi (`$transaction` untuk count + findMany list task), query terstruktur (filter/sort/pagination).
- **MongoDB (Mongoose)** — `events`: log append-only, `properties` heterogen per nama event (Mixed), write-heavy,
  cocok untuk agregasi `$group`/`$facet`. Index: `eventId` unik, `{ eventName, occurredAt }`, `{ userId, occurredAt }`,
  `{ occurredAt }`.
- Trade-off: tanpa FK di Mongo (validasi dilakukan saat ingest — user diambil dari sesi yang sudah tervalidasi
  di PostgreSQL). Data user tidak diduplikasi, hanya `userId`; Event Explorer menampilkan id singkat.

## 2. Pencarian task & index trigram

- Pencarian memakai `ILIKE '%kata%'` pada `title` **dan** `description` (case-insensitive).
- Agar tetap cepat, dua migration menambahkan extension `pg_trgm` + GIN index `tasks_title_trgm_idx` dan
  `tasks_description_trgm_idx`. Prisma tidak bisa mengekspresikan index trigram di `schema.prisma`, jadi dibuat
  lewat migration SQL manual (`prisma/migrations/20261218*`).
- `sortBy=priority|status` memanfaatkan urutan enum PostgreSQL (LOW→URGENT, TODO→DONE), bukan urutan alfabet.

## 3. Autentikasi

- Access token JWT (15 menit) + refresh token (7 hari, rotasi) dalam cookie `httpOnly` + `SameSite=Lax`.
  Refresh token disimpan sebagai hash SHA-256 di `refresh_tokens` (bukan token asli), sehingga bocornya tabel
  tidak langsung memberi akses.
- Rotasi: setiap refresh mencabut baris lama (`revokedAt`) dan menerbitkan pasangan token baru. Pemakaian ulang
  refresh token lama → 401. (Tidak ada pencabutan seluruh "token family" — cukup untuk lingkup test ini.)
- Refresh cookie dibatasi path `/api/auth` sehingga tidak ikut terkirim ke request lain.
- Next.js me-rewrite `/api/*` ke NestJS (`apps/web/next.config.ts`) → semua request browser same-origin:
  cookie aman tanpa CORS credentials dan tanpa URL API absolut di bundle.
- **JwtAuthGuard custom** (tanpa `passport`/`passport-jwt`): `JwtService.verifyAsync` + ambil token dari cookie
  (fallback `Authorization: Bearer`). Guard kemudian memuat user dari PostgreSQL → penonaktifan akun / perubahan
  role berlaku seketika. Trade-off: satu query DB per request (dapat di-cache bila perlu).
- Password: bcryptjs (pure JS, tanpa kompilasi native di Windows), 10 rounds. Saat email tidak ditemukan,
  bcrypt tetap dijalankan terhadap hash dummy agar waktu respons tidak membocorkan apakah email terdaftar.
- Login tidak membedakan pesan "email salah" vs "password salah" (401 generik).

## 4. RBAC

- Role `ADMIN`, `MANAGER`, `MEMBER`.
- `@Roles(...)` + `RolesGuard` (global, terdaftar setelah `JwtAuthGuard`) untuk aturan sederhana
  (mis. `DELETE /tasks/:id` hanya ADMIN/MANAGER, `/events` & `/users` khusus ADMIN).
- Policy per-resource di `apps/api/src/tasks/task-policy.ts` (fungsi murni, diuji unit):
  update task = ADMIN/MANAGER atau creator/assignee; komentar = penulis atau ADMIN.
- Endpoint `/users?assignable=true` terbuka untuk semua user login (dropdown assignee di form task), sedangkan
  list user lengkap + `PATCH /users/:id` hanya ADMIN. Policy ini dicek di controller karena bergantung query param.
- Enum di API memakai enum Prisma (`@prisma/client`), di web memakai enum dari `packages/shared` — keduanya
  bernilai string yang sama; `packages/shared/src/events.ts` (whitelist event) dipakai bersama API & web.

## 5. Event tracking

- Whitelist 12 nama event di `packages/shared/src/events.ts`; server menolak nama di luar daftar.
- Idempotensi: `eventId` (uuid) unik; ingest memakai `bulkWrite` + `$setOnInsert` upsert sehingga retry/beacon
  tidak menggandakan data. Response melaporkan `accepted`, `duplicates`, `rejected`.
- Single event dengan nama asing → 400 (validasi DTO). Batch: item valid tetap disimpan, item asing masuk
  `rejected` — supaya satu item rusak tidak membuang seluruh batch analitik.
- `occurredAt` (klien) di-clamp ke waktu server (`receivedAt`) agar tidak ada event "masa depan".
- `userId` selalu dari sesi; field `userId` di body ditolak sebagai field asing.
- IP tidak disimpan mentah, hanya `ipHash` = SHA-256(salt + ip) dengan `EVENT_IP_HASH_SALT`.
- Client (`apps/web/src/lib/analytics.ts`): antrean + batch 20 event / 2 detik; flush saat `pagehide`/
  `visibilitychange` dengan `navigator.sendBeacon`; batch gagal dikembalikan ke antrean. `page.viewed` memakai
  ref guard agar tidak dobel di React StrictMode (dev).
- Agregasi `GET /events/stats` memakai `$facet` (byName, byDay via `$dateToString`, total + uniqueUsers
  via `$addToSet`).
- Verifikasi 4 lapis: halaman Event Explorer, e2e test, `pnpm verify:events`, query `mongosh` langsung.

## 6. Validasi & format error

- `ValidationPipe` global: `whitelist`, `forbidNonWhitelisted`, `transform`, implicit conversion.
  Field asing → 400 (termasuk upaya memalsukan `userId` pada event).
- DTO nullable (`description`, `dueDate`, `assigneeId`) menerima `null` untuk mengosongkan; string kosong
  pada `description` dikonversi menjadi `null`.
- `HttpExceptionFilter` global menyeragamkan error: `HttpException`, error Prisma (P2002→409, P2025→404,
  P2003→400), dan error tak terduga → 500 tanpa membocorkan detail internal (detail hanya di log).
- Error validasi memakai pesan berbahasa Indonesia agar konsisten dengan UI.

## 7. Frontend

- Next.js App Router; halaman terproteksi ada di route group `(app)` dengan layout client yang memanggil
  `useRequireAuth()` (GET `/auth/me`; 401 → `null` → redirect `/login`).
- Data fetching: TanStack Query. `useMe` dipakai untuk sesi; `placeholderData: keepPreviousData` untuk list.
  Mutasi meng-invalidasi query terkait (`['tasks']`, `['task', id]`, `['comments', taskId]`).
- Event `task.status_changed` di-emit dengan membandingkan status dari cache sebelum invalidasi.
- Form task & filter memakai `zod` untuk validasi client-side (server tetap sumber kebenaran).
- Komponen UI kecil buatan sendiri (button/input/select/textarea/badge/dialog) dengan Tailwind 4 — tanpa
  menambah dependency UI library.
- Dashboard menghitung ringkasan dari maks. 100 task terbaru (endpoint statistik terpisah tidak dibuat agar
  kontrak API tetap ringkas); total tetap diambil dari `meta.total`.

## 8. Catatan teknis (temuan saat implementasi)

- **Mongoose 9 + Jest**: driver `mongodb@7` membangun metadata handshake dengan dynamic `import('os')`.
  Di sandbox VM Jest tanpa flag ESM, dynamic import gagal sehingga handshake ditolak server Mongo
  (`Missing required sub-document 'driver'`). Solusi: script `test:e2e` menjalankan
  `node --experimental-vm-modules node_modules/jest/bin/jest.js ...` — tanpa perubahan kode aplikasi.
- **Mongoose 9 types**: `FilterQuery` tidak lagi diekspor; dipakai `QueryFilter<T>`.
- **tsconfig.build.json** harus mengecualikan `prisma/` agar output build tetap `dist/main.js`
  (bukan `dist/src/main.js`).
- **PowerShell + Prisma**: profile lokal memakai `ErrorActionPreference=Stop`, sehingga output stderr Prisma
  dianggap error shell; gunakan redirect output (mis. `Start-Process -RedirectStandardError`) saat menjalankan
  perintah Prisma di Windows.
- **Vitest 5 / Vite 8**: tsconfig Next memakai `jsx: "preserve"`, sehingga `vitest.config.ts` mengatur
  `oxc: { jsx: { runtime: 'automatic' } }` agar JSX di-transform saat test.
- **Prisma 7 warning**: konfigurasi seed di `package.json#prisma` deprecated (masih berfungsi di Prisma 6).

## 9. Trade-off yang disengaja (batas waktu 4–6 jam)

- Test e2e berjalan terhadap database pengembangan (bukan database test terpisah) — data test memakai email
  unik `*@e2e.taskplatform.test` dan dibersihkan di `afterAll`; paralelisme dibatasi `maxWorkers: 1`.
- Soft delete: `deletedAt` difilter manual di setiap query (`where: { deletedAt: null }`) — Prisma tidak punya
  soft delete bawaan; query dibuat eksplisit alih-alih middleware global.
- Tidak ada endpoint statistik task terpisah; dashboard menghitung dari 100 task terbaru.
- Tidak ada fitur lupa password, verifikasi email, atau upload lampiran.
- Rate limiter in-memory per proses (bukan Redis) — cukup untuk single instance.
- Swagger hanya dokumentasi (tanpa codegen); contoh response lengkap ada di `docs/API.md`.
- CI (`.github/workflows/ci.yml`) punya dua job: `checks` (lint + unit/komponen, tanpa database) dan
  `e2e` (service container PostgreSQL 16 + MongoDB 7 → `prisma:deploy` → `prisma:seed` → 44 test e2e API).
  `pnpm verify:events` tetap lokal karena membutuhkan API yang sedang listening.

## 10. Poin opsional (nilai tambah)

**Performa / skalabilitas — sebagian, menyatu dengan implementasi inti**
- GIN trigram index pada `tasks.title` & `tasks.description` untuk `ILIKE %kata%`; index MongoDB
  `eventId` (unik), `{ eventName, occurredAt }`, `{ userId, occurredAt }`, `{ occurredAt }`.
- Satu round-trip per request: `$transaction([count, findMany])` untuk list task, `$facet` untuk
  `GET /events/stats`, `bulkWrite` + `$setOnInsert` untuk ingest batch.
- Cache in-memory 30 dtk untuk `GET /events/stats` per filter (`EventsService.statsCache`, key = filter
  JSON); dikosongkan saat ingest menyimpan event baru, tidak saat duplikat. Asumsi satu instance API.
- Frontend: TanStack Query `staleTime` 30 dtk (global) / 5 mnt (daftar user), `keepPreviousData` saat
  ganti filter/halaman, invalidasi selektif per key; antrean analytics di-batch 20 event / 2 dtk + `sendBeacon`.
- Sengaja tidak dibuat (trade-off waktu): cache Redis (stats & rate limiter masih in-memory per proses),
  cursor pagination, virtualisasi tabel.

**Keamanan tambahan — sudah ada**
- `helmet`, CORS whitelist via env, validasi env fail-fast, `ValidationPipe` (`whitelist` +
  `forbidNonWhitelisted`) sehingga field asing ditolak.
- Rate limit: global 300/menit; register 10/menit, login 20/menit, refresh 60/menit (`@Throttle`).
- Cookie `httpOnly` + `SameSite=Lax`; refresh token di-hash SHA-256, rotasi + deteksi reuse (token lama
  dipakai ulang → 401); bcrypt dummy hash agar timing login tidak membocorkan keberadaan email; pesan
  error generik; `ipHash` (SHA-256 + salt) alih-alih IP mentah; filter error tidak membocorkan stack.
- Guard memuat user dari DB tiap request → penonaktifan akun / perubahan role berlaku seketika.
- Sengaja tidak dibuat: CSRF token eksplisit (mitigasi: `SameSite=Lax` + body JSON), CSP aktif
  (dimatikan agar Swagger UI jalan), 2FA.

**PHP (Laravel) / legacy system — tidak dikerjakan.** Stack yang diminta adalah Next.js + NestJS dan
waktu 4–6 jam difokuskan pada kualitas deliverable inti (auth, RBAC, task, komentar, event tracking,
test, dokumentasi). Familiaritas PHP tidak dapat ditunjukkan lewat kode di repo ini.

**Vue.js / Angular — tidak dikerjakan.** Alasan sama; frontend memakai Next.js 15 sesuai brief.

