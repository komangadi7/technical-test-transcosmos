# Task Platform — Technical Test (Next.js + NestJS)

Task management platform dengan autentikasi cookie httpOnly, role-based access control, workflow task +
komentar, serta event tracking yang dapat diverifikasi (PostgreSQL + MongoDB).

## Fitur

- **Auth** — register, login, refresh (rotasi refresh token + deteksi reuse), logout, `GET /auth/me`.
  Password di-hash bcrypt (10 rounds); access token JWT 15 menit + refresh token 7 hari di cookie `httpOnly`.
- **RBAC** — role `ADMIN`, `MANAGER`, `MEMBER` ditegakkan lewat `@Roles()` + `RolesGuard` dan policy per-resource
  (`tasks/task-policy.ts`). Perubahan role / penonaktifan akun langsung berlaku (guard memuat user dari DB).
- **Tasks** — CRUD, soft delete (`deletedAt`), filter status/prioritas/assignee (termasuk `unassigned`),
  pencarian judul & deskripsi (ILIKE, didukung GIN trigram index), sort, dan pagination.
- **Comments** — tambah/edit/hapus komentar (soft delete); edit/hapus hanya penulis atau ADMIN.
- **Event tracking** — 12 nama event whitelist (`packages/shared`), ingest single/batch, idempoten (`eventId`),
  `occurredAt` di-clamp, `userId` dari sesi, IP di-hash; review & agregasi khusus ADMIN + halaman Event Explorer.
- **Lainnya** — Swagger di `/api/docs`, `GET /api/health` (status PostgreSQL & MongoDB), rate limiting,
  error format konsisten, helmet, CORS whitelist.

## Stack

| Layer    | Teknologi |
| -------- | --------- |
| Frontend | Next.js 15 (App Router) · React 19 · Tailwind CSS 4 · TanStack Query 5 · zod |
| Backend  | NestJS 11 · Prisma 6 (PostgreSQL 16) · Mongoose 9 (MongoDB 7) · JWT cookie httpOnly |
| Testing  | Jest + Supertest (API unit & e2e) · Vitest + Testing Library (Web) |
| Tooling  | pnpm workspace · Docker Compose · Swagger (`/api/docs`) |

> Versi dipilih dengan alasan kompatibilitas environment lokal (Node 22.12): Prisma 6.x (Prisma 7
> mensyaratkan Node ^22.18), NestJS 11 dan TypeScript 5.9 (stabil untuk decorator Nest).
> Detail keputusan ada di `docs/DECISIONS.md`.

## Struktur

```
apps/api        NestJS API (REST, auth, RBAC, tasks, comments, events, health)
apps/web        Next.js frontend (rewrites /api/* -> NestJS agar cookie same-origin)
packages/shared enum (Role, TaskStatus, Priority) + whitelist nama event
docs/           docs/API.md (kontrak endpoint) & docs/DECISIONS.md (keputusan desain)
scripts/        verify-events.mjs — verifikasi event tracking end-to-end
```

## Prasyarat

- Node.js ≥ 22.12 (lihat `.nvmrc`) dan pnpm 9.15
- Docker (PostgreSQL 16 di port **55432**, MongoDB 7 di port **27018**)

## Quick start

```powershell
pnpm install
pnpm db:up                                                        # PostgreSQL :55432, MongoDB :27018
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item apps/web/.env.example apps/web/.env
pnpm db:deploy                                                    # prisma migrate deploy (3 migration) + prisma generate
pnpm db:seed                                                      # 4 user demo, 15 task (1 soft-deleted), 5 komentar
pnpm dev                                                          # api :4000, web :3000
```

- Web: http://localhost:3000
- API: http://localhost:4000/api · Swagger: http://localhost:4000/api/docs · Health: `/api/health`

Akun demo (semua password `Password123!`):

| Email                        | Role    |
| ---------------------------- | ------- |
| `admin@taskplatform.test`    | ADMIN   |
| `manager@taskplatform.test`  | MANAGER |
| `member@taskplatform.test`   | MEMBER  |
| `member2@taskplatform.test`  | MEMBER  |

Halaman login menyediakan tombol isi-otomatis untuk keempat akun demo.

## Matriks akses (RBAC)

| Aksi | ADMIN | MANAGER | MEMBER |
| ---- | :---: | :-----: | :----: |
| Lihat list & detail task | ✅ | ✅ | ✅ |
| Buat task | ✅ | ✅ | ✅ |
| Update task | ✅ semua | ✅ semua | hanya task yang dibuat / di-assign ke dia |
| Hapus task (soft delete) | ✅ | ✅ | ❌ |
| Tambah komentar | ✅ | ✅ | ✅ |
| Edit / hapus komentar | ✅ semua | hanya miliknya | hanya miliknya |
| `GET /users?assignable=true` (dropdown assignee) | ✅ | ✅ | ✅ |
| `GET /users` (semua user) & `PATCH /users/:id` | ✅ | ❌ | ❌ |
| `POST /events` (ingest) | ✅ | ✅ | ✅ |
| `GET /events`, `GET /events/stats`, halaman `/events` | ✅ | ❌ | ❌ |

## Event tracking

12 event yang diizinkan (`packages/shared/src/events.ts`): `auth.registered`, `auth.logged_in`,
`auth.logged_out`, `page.viewed`, `task.list_viewed`, `task.searched`, `task.created`, `task.updated`,
`task.status_changed`, `task.deleted`, `comment.created`, `comment.deleted`.

Alur di frontend (`apps/web/src/lib/analytics.ts`):

1. `trackEvent(nama, properties)` → event masuk antrean (dengan `eventId` uuid + `occurredAt` klien).
2. Antrean dikirim batch maksimal 20 event setiap 2 detik, atau langsung saat tab ditinggalkan
   (`pagehide`/`visibilitychange`) memakai `navigator.sendBeacon`.
3. `POST /api/events` memvalidasi nama terhadap whitelist, mengambil `userId` dari sesi (bukan body),
   meng-clamp `occurredAt` ke waktu server, meng-hash IP, dan menyimpan idempoten berdasarkan `eventId`.
   `GET /api/events/stats` di-cache in-memory 30 detik per filter dan diinvalidasi saat event baru tersimpan.

Verifikasi 4 lapis:

1. **Event Explorer** (ADMIN) di `/events` — ringkasan agregat + tabel event.
2. **E2E test** `apps/api/test/events.e2e-spec.ts` — termasuk query langsung ke MongoDB lewat Mongoose.
3. **`pnpm verify:events`** — skrip `scripts/verify-events.mjs` (butuh API & MongoDB berjalan):
   login admin → single event → duplikat → nama asing → batch → review via API → query langsung MongoDB.
4. **Query Mongo langsung**:

```powershell
docker exec task-platform-mongo mongosh --quiet task_platform_events --eval "db.events.find().sort({ receivedAt: -1 }).limit(5).pretty()"
```

## Test & verifikasi

```powershell
pnpm lint                                    # tsc --noEmit untuk shared, api (termasuk test), web
pnpm test                                    # shared + api unit (Jest) + web (Vitest)
pnpm --filter @task-platform/api test:e2e    # 44 e2e test (butuh DB + seed; data test dibersihkan otomatis)
pnpm verify:events                           # butuh API + MongoDB berjalan
```

Catatan e2e:

- `test:e2e` dijalankan dengan `node --experimental-vm-modules`. Driver MongoDB 7 memakai dynamic
  `import('os')` untuk metadata handshake; tanpa flag itu Jest (sandbox VM) gagal dengan
  `Missing required sub-document 'driver'` — lihat `docs/DECISIONS.md` §8.
- Data test memakai email unik `*@e2e.taskplatform.test` dan dihapus di `afterAll`. Akun demo seed
  diperlukan untuk satu skenario (menonaktifkan akun), jadi jalankan `pnpm db:seed` lebih dulu.
- Test e2e berjalan terhadap database pengembangan yang sama (tidak ada database test terpisah).
- Job CI `e2e` (`.github/workflows/ci.yml`) menjalankan alur ini otomatis: service container PostgreSQL 16
  + MongoDB 7 → `prisma:deploy` → `prisma:seed` → `test:e2e`. `pnpm verify:events` tetap lokal.

## Dokumentasi lanjutan

- `docs/API.md` — daftar endpoint, bentuk request/response, dan kode status.
- `docs/DECISIONS.md` — pembagian SQL vs NoSQL, desain auth, RBAC, event tracking, trade-off, dan catatan teknis.
