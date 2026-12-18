# Task Platform — Technical Test (Next.js + NestJS)

Task management platform dengan autentikasi, role-based access control, workflow task + komentar,
serta website event tracking yang dapat diverifikasi.

> **Status:** 🚧 scaffold (Fase 0). Struktur repo, konfigurasi, Docker, dan skema data awal sudah ada;
> implementasi fitur diisi bertahap (lihat checklist di bawah).

## Stack

| Layer    | Teknologi |
| -------- | --------- |
| Frontend | Next.js 15 (App Router) · React 19 · Tailwind CSS 4 · TanStack Query 5 · zod |
| Backend  | NestJS 11 · Prisma 6 (PostgreSQL 16) · Mongoose 9 (MongoDB 7) · JWT (cookie httpOnly) |
| Testing  | Jest + Supertest (API) · Vitest + Testing Library (Web) |
| Tooling  | pnpm workspace · Docker Compose · Swagger (`/api/docs`) |

> Versi dipilih dengan alasan kompatibilitas environment lokal (Node 22.12): Prisma 6.x (Prisma 7
> mensyaratkan Node ^22.18), NestJS 11 (matur) dan TypeScript 5.9 (stabil untuk decorator Nest).
> Detail ada di `docs/DECISIONS.md`.

## Struktur

```
apps/api        NestJS API (REST, auth, RBAC, tasks, comments, events)
apps/web        Next.js frontend (rewrites /api/* -> NestJS agar cookie same-origin)
packages/shared enum (Role, TaskStatus, Priority) + whitelist nama event
docs/           keputusan desain & ringkasan API
scripts/        verify-events.mjs — skrip verifikasi event tracking
```

## Roadmap implementasi

- [x] Fase 0 — scaffold, Docker Compose (PostgreSQL 55432, MongoDB 27018), Prisma schema, shared package
- [x] Fase 1 — migration `init` + index trigram judul task, seed data (4 user demo, 15 task, 5 komentar)
- [ ] Fase 2 — koneksi Mongoose, auth (register/login/refresh/logout), RBAC guard, users, tasks CRUD + query, comments, events API, Swagger
- [ ] Fase 3 — test backend (unit + e2e)
- [ ] Fase 4 — frontend: auth pages, protected layout, tasks UI, komentar, analytics lib, Event Explorer
- [ ] Fase 5 — test frontend + `pnpm verify:events`
- [ ] Fase 6 — dokumentasi final (README lengkap, DECISIONS, langkah verifikasi event)

## Quick start (dilengkapi di Fase 6)

```powershell
pnpm install
docker compose up -d          # PostgreSQL :55432, MongoDB :27018
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item apps/web/.env.example apps/web/.env
pnpm --filter @task-platform/api exec prisma migrate deploy   # atau: pnpm db:migrate
pnpm db:seed
pnpm dev                      # api :4000, web :3000
```

- Web: http://localhost:3000
- API: http://localhost:4000/api
- Swagger: http://localhost:4000/api/docs

Akun demo (semua password `Password123!`): `admin@taskplatform.test`, `manager@taskplatform.test`,
`member@taskplatform.test`, `member2@taskplatform.test`.

## Test & verifikasi

```powershell
pnpm test                                   # seluruh workspace
pnpm --filter @task-platform/api test       # unit test backend
pnpm --filter @task-platform/api test:e2e   # e2e backend
pnpm verify:events                          # verifikasi event tracking end-to-end
```
