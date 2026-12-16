-- Pencarian: indeks teks penuh berbobot, dan pg_trgm untuk cadangan salah ketik pada judul. Hanya menambah.
CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "articles_fts_idx" ON "articles" USING gin ((setweight(to_tsvector('simple', "title"), 'A') || setweight(to_tsvector('simple', "summary"), 'B') || setweight(to_tsvector('simple', "body"), 'C')));
