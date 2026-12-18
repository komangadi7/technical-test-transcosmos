# Design Decisions & Trade-offs

> Diisi lengkap di Fase 6. Ringkasan keputusan yang sudah ditetapkan:

## 1. Pembagian SQL vs NoSQL

- **PostgreSQL (Prisma)** — `users`, `refresh_tokens`, `tasks`, `comments`: relasi ketat (FK),
  constraint, transaksi, query terstruktur (filter/sort/pagination).
- **MongoDB (Mongoose)** — `events`: log append-only, `properties` heterogen per nama event,
  write-heavy, cocok untuk agregasi `$group`/`$facet`.
- Trade-off: tanpa FK di Mongo (validasi entity saat ingest), data user tidak diduplikasi (hanya `userId`).

## 2. Autentikasi

- Access token JWT (15 menit) + refresh token (7 hari, rotasi, disimpan hash-nya di SQL) dalam
  cookie `httpOnly` + `SameSite=Lax`.
- Next.js me-rewrite `/api/*` ke NestJS → semua request browser same-origin, cookie aman tanpa
  CORS credentials.
- Password: bcryptjs (pure JS, tanpa kompilasi native di Windows).

## 3. RBAC

- Role: `ADMIN`, `MANAGER`, `MEMBER`. Matrix lengkap ditulis di README (diisi Fase 2/6).

## 4. Event tracking

- Whitelist nama event di `packages/shared/src/events.ts`; server menolak nama di luar daftar.
- `eventId` (uuid) unik → idempotensi; `occurredAt` (klien, di-clamp) + `receivedAt` (server).
- Verifikasi 4 lapis: Event Explorer in-app, e2e test, `pnpm verify:events`, query Mongo langsung.

## 5. Trade-off yang disengaja (batas waktu 4–6 jam)

- (diisi di Fase 6)
