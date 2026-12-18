# API Reference

Base URL: `http://localhost:4000/api` · Swagger interaktif: `http://localhost:4000/api/docs`

## Autentikasi

- Login/register men-set dua cookie `httpOnly` `SameSite=Lax`:
  - `access_token` (JWT, default 15 menit) — path `/`
  - `refresh_token` (JWT, default 7 hari, hash-nya disimpan di tabel `refresh_tokens`) — path `/api/auth`
- Request terautentikasi: cookie `access_token`, atau header `Authorization: Bearer <access_token>`.
- Refresh token dirotasi setiap `POST /auth/refresh`; token lama langsung dicabut sehingga pemakaian ulang → 401.
- Guard global memuat user dari PostgreSQL setiap request → perubahan role / akun dinonaktifkan langsung berlaku.

## Format error (semua endpoint)

```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": "title harus 3-160 karakter",
  "path": "/api/tasks",
  "timestamp": "2026-12-18T10:00:00.000Z"
}
```

`message` bisa string atau array (error validasi). Body dengan field asing ditolak 400 (`forbidNonWhitelisted`).

## Auth

| Method | Path             | Akses  | Sukses | Keterangan |
| ------ | ---------------- | ------ | ------ | ---------- |
| POST   | `/auth/register` | public | 201 | Body: `{ email, name, password }` → `{ user }` + cookie sesi. Role default `MEMBER`. Email duplikat → 409. |
| POST   | `/auth/login`    | public | 200 | Body: `{ email, password }` → `{ user }` + cookie sesi. Salah → 401. |
| POST   | `/auth/refresh`  | cookie | 200 | Baca cookie `refresh_token`, rotasi → `{ user }` + cookie baru. Gagal → 401 + cookie dibersihkan. |
| POST   | `/auth/logout`   | auth   | 200 | Cabut refresh token di cookie, hapus kedua cookie → `{ success: true }`. |
| GET    | `/auth/me`       | auth   | 200 | `{ user }` profil user saat ini. |

Bentuk `user`: `{ id, email, name, role, isActive, createdAt, updatedAt }` (tanpa `passwordHash`).

Aturan password: 8–72 karakter, mengandung huruf dan angka.

Throttling: register 10/menit, login 20/menit, refresh 60/menit, endpoint lain 300/menit per IP.

## Users

| Method | Path                     | Akses | Sukses | Keterangan |
| ------ | ------------------------ | ----- | ------ | ---------- |
| GET    | `/users?assignable=true` | auth  | 200 | `{ data: [{ id, email, name, role }] }` — user aktif untuk dropdown assignee. |
| GET    | `/users`                 | ADMIN | 200 | `{ data: User[] }` seluruh user. Non-ADMIN → 403. |
| PATCH  | `/users/:id`             | ADMIN | 200 | Body: `{ name?, role?, isActive? }` → `{ data: User }`. Tidak boleh menonaktifkan / mengubah role akun sendiri (400). Menonaktifkan akun mencabut semua refresh token-nya. |

## Tasks

| Method | Path          | Akses          | Sukses | Keterangan |
| ------ | ------------- | -------------- | ------ | ---------- |
| GET    | `/tasks`      | auth           | 200 | `{ data: Task[], meta }` — lihat query di bawah. |
| POST   | `/tasks`      | auth           | 201 | `{ data: Task }` — `createdById` = user login. |
| GET    | `/tasks/:id`  | auth           | 200 | `{ data: Task }` — 404 bila tidak ada / sudah di-soft delete. |
| PATCH  | `/tasks/:id`  | policy         | 200 | `{ data: Task }` — ADMIN/MANAGER atau creator/assignee; selain itu 403. |
| DELETE | `/tasks/:id`  | ADMIN, MANAGER | 200 | `{ data: { id, deletedAt } }` — soft delete (baris tetap ada). MEMBER → 403. |

Query `GET /tasks`:

| Parameter    | Tipe | Default | Keterangan |
| ------------ | ---- | ------- | ---------- |
| `page`       | int ≥ 1 | 1 | |
| `limit`      | int 1–100 | 20 | > 100 → 400 |
| `search`     | string ≤ 120 | - | ILIKE `%kata%` pada `title` **dan** `description` (GIN trigram index) |
| `status`     | `TODO` `IN_PROGRESS` `IN_REVIEW` `DONE` | - | |
| `priority`   | `LOW` `MEDIUM` `HIGH` `URGENT` | - | |
| `assigneeId` | UUID atau `unassigned` | - | `unassigned` = task tanpa assignee |
| `sortBy`     | `createdAt` `updatedAt` `dueDate` `priority` `status` `title` | `createdAt` | `priority`/`status` mengikuti urutan enum di PostgreSQL |
| `sortOrder`  | `asc` `desc` | `desc` | |

Body `POST /tasks` dan `PATCH /tasks/:id` (semua opsional saat PATCH, minimal satu field):

```json
{
  "title": "Analisis fundamental BBCA",
  "description": "Cek P/E dan PBV",
  "status": "TODO",
  "priority": "HIGH",
  "dueDate": "2026-12-24T12:00:00.000Z",
  "assigneeId": "00000000-0000-4000-8000-000000000003"
}
```

`PATCH` dengan `{}` → 400. `assigneeId: null` melepas assignee, `description: null` / `dueDate: null` mengosongkan
nilai. `assigneeId` yang tidak ada / nonaktif → 400.

Bentuk `Task`:

```json
{
  "id": "uuid",
  "title": "…",
  "description": "… | null",
  "status": "IN_PROGRESS",
  "priority": "HIGH",
  "dueDate": "ISO | null",
  "createdById": "uuid",
  "assigneeId": "uuid | null",
  "deletedAt": null,
  "createdAt": "ISO",
  "updatedAt": "ISO",
  "createdBy": { "id": "…", "email": "…", "name": "…", "role": "MANAGER" },
  "assignee": { "id": "…", "email": "…", "name": "…", "role": "MEMBER" },
  "commentCount": 2
}
```

`meta`: `{ page, limit, total, totalPages, hasNextPage, hasPreviousPage }`.

## Comments

| Method | Path                      | Akses              | Sukses | Keterangan |
| ------ | ------------------------- | ------------------ | ------ | ---------- |
| GET    | `/tasks/:taskId/comments` | auth               | 200 | `{ data: Comment[] }` urut lama → baru. Task tidak ada → 404. |
| POST   | `/tasks/:taskId/comments` | auth               | 201 | Body `{ body }` (1–2000 karakter) → `{ data: Comment }`. |
| PATCH  | `/comments/:id`           | penulis atau ADMIN | 200 | Body `{ body }` → `{ data: Comment }`. Selain itu 403. |
| DELETE | `/comments/:id`           | penulis atau ADMIN | 200 | `{ data: { id, deletedAt } }` — soft delete. |

`Comment`: `{ id, taskId, authorId, body, createdAt, updatedAt, author: { id, email, name, role } }`.

## Events (tracking, MongoDB)

| Method | Path            | Akses | Sukses | Keterangan |
| ------ | --------------- | ----- | ------ | ---------- |
| POST   | `/events`       | auth  | 202 | Ingest single atau batch → `{ accepted, duplicates, rejected }` |
| GET    | `/events`       | ADMIN | 200 | `{ data: Event[], meta }` filter `eventName, userId, from, to, page, limit` |
| GET    | `/events/stats` | ADMIN | 200 | `{ data: { total, uniqueUsers, byName, byDay } }` (filter sama, tanpa pagination). Di-cache in-memory 30 dtk per filter; cache dikosongkan saat event baru tersimpan |

`POST /events` — bentuk single:

```json
{ "eventId": "uuid (opsional)", "eventName": "page.viewed", "properties": { "page": "tasks" }, "occurredAt": "ISO (opsional)", "path": "/tasks" }
```

Bentuk batch: `{ "events": [ { "eventName": "task.created", "properties": { } }, … ] }` (1–50 item, > 50 → 400).

- `eventName` wajib dari whitelist 12 event (`packages/shared/src/events.ts`). Single event dengan nama asing → 400.
  Pada batch, item dengan nama asing tidak disimpan dan dilaporkan di `rejected: [{ eventName, reason }]`;
  item valid tetap disimpan.
- Idempoten berdasarkan `eventId`: kirim ulang → `accepted: 0, duplicates: 1`.
- `userId` selalu dari sesi (field `userId` di body ditolak 400 sebagai field asing).
- `occurredAt` masa depan di-clamp ke waktu server (`receivedAt`); `ipHash` = SHA-256(`EVENT_IP_HASH_SALT`:`ip`).
- `properties` bebas (objek), dibatasi body default 100 KB.

Bentuk `Event` pada response: `{ id, eventId, eventName, userId, properties, occurredAt, receivedAt, path, userAgent }`.

## Lain-lain

| Method | Path      | Akses  | Keterangan |
| ------ | --------- | ------ | ---------- |
| GET    | `/health` | public | `{ status: "ok" \| "degraded", uptime, timestamp, services: { postgres: "up"\|"down", mongo: "up"\|"down" } }` |
| GET    | `/api/docs` | public | Swagger UI |

