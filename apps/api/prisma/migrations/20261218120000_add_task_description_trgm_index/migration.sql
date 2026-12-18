-- Pencarian task mencakup title dan description (ILIKE '%kata%').
-- Extension pg_trgm sudah dibuat di migration sebelumnya; tambahkan GIN index untuk description
-- agar Postgres dapat memakai BitmapOr dari kedua index trigram.
CREATE INDEX IF NOT EXISTS "tasks_description_trgm_idx" ON "tasks" USING GIN ("description" gin_trgm_ops);
