# API Overview

Base URL: `http://localhost:4000/api` · Dokumentasi interaktif: `/api/docs` (Swagger, aktif di Fase 2).

## Rencana endpoint

### Auth

| Method | Path              | Akses  | Keterangan                                |
| ------ | ----------------- | ------ | ----------------------------------------- |
| POST   | `/auth/register`  | public | Daftar user (default role MEMBER)         |
| POST   | `/auth/login`     | public | Login, set cookie access + refresh        |
| POST   | `/auth/refresh`   | cookie | Rotasi refresh token                      |
| POST   | `/auth/logout`    | auth   | Cabut refresh token, hapus cookie         |
| GET    | `/auth/me`        | auth   | Profil user saat ini                      |

### Users

| Method | Path                    | Akses | Keterangan                               |
| ------ | ----------------------- | ----- | ---------------------------------------- |
| GET    | `/users?assignable=true`| ADMIN | List user ringan untuk dropdown assignee |

### Tasks

| Method | Path          | Akses           | Keterangan                                                              |
| ------ | ------------- | --------------- | ----------------------------------------------------------------------- |
| GET    | `/tasks`      | auth            | `page, limit, search, status, priority, assigneeId, sortBy, sortOrder`  |
| POST   | `/tasks`      | auth            | Buat task                                                               |
| GET    | `/tasks/:id`  | auth            | Detail task                                                             |
| PATCH  | `/tasks/:id`  | auth (policy)   | Update task (ADMIN/MANAGER atau creator/assignee)                       |
| DELETE | `/tasks/:id`  | ADMIN, MANAGER  | Soft delete                                                             |

### Comments

| Method | Path                    | Akses                | Keterangan               |
| ------ | ----------------------- | -------------------- | ------------------------ |
| GET    | `/tasks/:id/comments`   | auth                 | List komentar            |
| POST   | `/tasks/:id/comments`   | auth                 | Tambah komentar          |
| PATCH  | `/comments/:id`         | author atau ADMIN    | Edit komentar            |
| DELETE | `/comments/:id`         | author atau ADMIN    | Soft delete komentar     |

### Events

| Method | Path             | Akses | Keterangan                                                        |
| ------ | ---------------- | ----- | ----------------------------------------------------------------- |
| POST   | `/events`        | auth  | Ingest event (single/batch) — nama event divalidasi whitelist     |
| GET    | `/events`        | ADMIN | Review event (`eventName, userId, from, to, page, limit`)         |
| GET    | `/events/stats`  | ADMIN | Ringkasan jumlah event per nama / per hari                        |

### Lain-lain

| Method | Path      | Akses  | Keterangan    |
| ------ | --------- | ------ | ------------- |
| GET    | `/health` | public | Health check  |
