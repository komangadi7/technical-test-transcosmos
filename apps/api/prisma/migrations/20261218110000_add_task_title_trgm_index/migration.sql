-- Pencarian judul task (ILIKE '%kata%') butuh index trigram agar tetap cepat.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS "tasks_title_trgm_idx" ON "tasks" USING GIN ("title" gin_trgm_ops);
