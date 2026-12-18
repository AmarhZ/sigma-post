import { and, asc, desc, eq, sql } from "drizzle-orm";
import { getDb } from "./db";
import { articles, series } from "./schema";
import type { SeriesInput } from "./series";

const live = eq(articles.status, "terbit");

async function uniqueSlug(base: string, exceptId = 0): Promise<string> {
  const db = await getDb();
  let slug = base;
  for (let n = 2; n < 50; n++) {
    const [hit] = await db.select({ id: series.id }).from(series).where(eq(series.slug, slug)).limit(1);
    if (!hit || hit.id === exceptId) return slug;
    slug = `${base}-${n}`;
  }
  return `${base}-${Date.now()}`;
}

export async function createSeries(v: SeriesInput): Promise<number> {
  const db = await getDb();
  const slug = await uniqueSlug(v.slug);
  const [r] = await db.insert(series).values({ slug, title: v.title, description: v.description }).returning({ id: series.id });
  return r.id;
}

/** Alamat (slug) sengaja tidak berubah saat judul diganti, supaya tautan yang sudah dibagikan tetap hidup. */
export async function updateSeries(id: number, v: SeriesInput): Promise<boolean> {
  const db = await getDb();
  const r = await db.update(series).set({ title: v.title, description: v.description }).where(eq(series.id, id)).returning({ id: series.id });
  return r.length > 0;
}

export async function deleteSeries(id: number): Promise<{ title: string; articles: number } | null> {
  const db = await getDb();
  const [s] = await db.select({ title: series.title }).from(series).where(eq(series.id, id)).limit(1);
  if (!s) return null;
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(articles).where(eq(articles.seriesId, id));
  await db.delete(series).where(eq(series.id, id)); // berita dilepas otomatis (on delete set null)
  return { title: s.title, articles: n };
}

export async function seriesId(id: number): Promise<number | null> {
  const db = await getDb();
  const [r] = await db.select({ id: series.id }).from(series).where(eq(series.id, id)).limit(1);
  return r?.id ?? null;
}

/** Untuk pilihan di editor. */
export async function seriesOptions(): Promise<{ id: number; title: string }[]> {
  const db = await getDb();
  return db.select({ id: series.id, title: series.title }).from(series).orderBy(asc(series.title)).limit(200);
}

/** Untuk halaman admin: semua liputan dengan jumlah berita (semua status) dan berita terbit. */
export async function listSeriesAdmin() {
  const db = await getDb();
  return db
    .select({
      id: series.id,
      slug: series.slug,
      title: series.title,
      description: series.description,
      total: sql<number>`count(${articles.id})::int`,
      published: sql<number>`count(${articles.id}) filter (where ${articles.status} = 'terbit')::int`,
    })
    .from(series)
    .leftJoin(articles, eq(articles.seriesId, series.id))
    .groupBy(series.id)
    .orderBy(desc(series.createdAt));
}

/** Liputan yang punya sedikitnya satu berita terbit; yang kosong atau semuanya draf tidak tampil ke publik. */
export async function listSeriesPublic() {
  const db = await getDb();
  return db
    .select({
      slug: series.slug,
      title: series.title,
      description: series.description,
      count: sql<number>`count(${articles.id})::int`,
      lastAt: sql<Date>`max(${articles.publishedAt})`.mapWith(articles.publishedAt), // jadi Date, bukan teks mentah dari driver
    })
    .from(series)
    .innerJoin(articles, and(eq(articles.seriesId, series.id), live))
    .groupBy(series.id)
    .orderBy(desc(sql`max(${articles.publishedAt})`));
}

export async function seriesBySlug(slug: string) {
  const db = await getDb();
  const [s] = await db.select().from(series).where(eq(series.slug, slug)).limit(1);
  return s ?? null;
}

/** Berita terbit dalam satu liputan, dari yang paling lama ke yang terbaru (urutan membaca cerita). */
export async function seriesArticles(id: number) {
  const db = await getDb();
  return db
    .select({ id: articles.id, slug: articles.slug, title: articles.title, summary: articles.summary, publishedAt: articles.publishedAt })
    .from(articles)
    .where(and(eq(articles.seriesId, id), live))
    .orderBy(asc(articles.publishedAt), asc(articles.id));
}

export async function seriesForSitemap(): Promise<{ slug: string; lastAt: Date | null }[]> {
  return (await listSeriesPublic()).map((s) => ({ slug: s.slug, lastAt: s.lastAt }));
}

/** Liputan tempat sebuah berita terbit berada, beserta seluruh berita terbit di dalamnya (untuk kotak "Bagian dari liputan"). */
export async function seriesContext(seriesIdOfArticle: number | null) {
  if (!seriesIdOfArticle) return null;
  const db = await getDb();
  const [s] = await db.select().from(series).where(eq(series.id, seriesIdOfArticle)).limit(1);
  if (!s) return null;
  return { series: s, items: await seriesArticles(s.id) };
}
