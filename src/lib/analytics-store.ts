import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { getDb } from "./db";
import { articles, articleViewsDaily, categories } from "./schema";
import { dayKey, fillSeries, lastDays, type Range, type Source } from "./analytics";

/**
 * Mencatat satu kunjungan pada berita terbit: total berjalan (untuk "terpopuler") dan hitungan harian per sumber.
 * Mengembalikan false bila berita tidak ada atau belum terbit. Tidak ada transaksi (driver HTTP), jadi bila
 * langkah kedua gagal, total tetap benar dan hanya satu hitungan harian yang terlewat.
 */
export async function recordView(articleId: number, source: Source, now = new Date()): Promise<boolean> {
  const db = await getDb();
  const hit = await db
    .update(articles)
    .set({ views: sql`${articles.views} + 1` })
    .where(and(eq(articles.id, articleId), eq(articles.status, "terbit")))
    .returning({ id: articles.id });
  if (hit.length === 0) return false;
  await db
    .insert(articleViewsDaily)
    .values({ articleId, day: dayKey(now), source, views: 1 })
    .onConflictDoUpdate({
      target: [articleViewsDaily.articleId, articleViewsDaily.day, articleViewsDaily.source],
      set: { views: sql`${articleViewsDaily.views} + 1` },
    });
  return true;
}

export type Analytics = {
  days: { day: string; views: number }[];
  total: number;
  previousTotal: number;
  today: number;
  top: { id: number; title: string; slug: string; categoryName: string | null; views: number }[];
  sources: { source: string; views: number }[];
  categories: { name: string; views: number }[];
};

/** Semua angka untuk halaman analitik, untuk `range` hari terakhir (termasuk hari ini) dan periode sebelumnya yang sama panjang. */
export async function loadAnalytics(range: Range, now = new Date()): Promise<Analytics> {
  const db = await getDb();
  const days = lastDays(range, now);
  const from = days[0];
  const to = days[days.length - 1];
  const prevDays = lastDays(range * 2, now).slice(0, range);
  const inRange = and(gte(articleViewsDaily.day, from), lte(articleViewsDaily.day, to));

  const [daily, prev, top, sources, cats] = await Promise.all([
    db
      .select({ day: articleViewsDaily.day, views: sql<number>`sum(${articleViewsDaily.views})::int` })
      .from(articleViewsDaily)
      .where(inRange)
      .groupBy(articleViewsDaily.day),
    db
      .select({ views: sql<number>`coalesce(sum(${articleViewsDaily.views}), 0)::int` })
      .from(articleViewsDaily)
      .where(and(gte(articleViewsDaily.day, prevDays[0]), lte(articleViewsDaily.day, prevDays[prevDays.length - 1]))),
    db
      .select({
        id: articles.id,
        title: articles.title,
        slug: articles.slug,
        categoryName: categories.name,
        views: sql<number>`sum(${articleViewsDaily.views})::int`,
      })
      .from(articleViewsDaily)
      .innerJoin(articles, eq(articleViewsDaily.articleId, articles.id))
      .leftJoin(categories, eq(articles.categoryId, categories.id))
      .where(inRange)
      .groupBy(articles.id, categories.name)
      .orderBy(desc(sql`sum(${articleViewsDaily.views})`), desc(articles.id))
      .limit(10),
    db
      .select({ source: articleViewsDaily.source, views: sql<number>`sum(${articleViewsDaily.views})::int` })
      .from(articleViewsDaily)
      .where(inRange)
      .groupBy(articleViewsDaily.source),
    db
      .select({ name: sql<string>`coalesce(${categories.name}, 'Tanpa kategori')`, views: sql<number>`sum(${articleViewsDaily.views})::int` })
      .from(articleViewsDaily)
      .innerJoin(articles, eq(articleViewsDaily.articleId, articles.id))
      .leftJoin(categories, eq(articles.categoryId, categories.id))
      .where(inRange)
      .groupBy(categories.name)
      .orderBy(desc(sql`sum(${articleViewsDaily.views})`)),
  ]);

  const series = fillSeries(daily, days);
  return {
    days: series,
    total: series.reduce((a, d) => a + d.views, 0),
    previousTotal: prev[0]?.views ?? 0,
    today: series[series.length - 1]?.views ?? 0,
    top,
    sources,
    categories: cats,
  };
}
