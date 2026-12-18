import { asc, eq, sql } from "drizzle-orm";
import { getDb } from "./db";
import { articleTags, articles, categories, homepage, notes, revisions, series, tags, users } from "./schema";
import { BACKUP_FORMAT, BACKUP_VERSION, safeUser } from "./backup";

/** Isi cadangan: semua konten dan struktur redaksi. Tanpa rahasia akun, log, laporan pembaca, dan hitungan kunjungan. */
export async function collectBackup(withRevisions: boolean) {
  const db = await getDb();
  const [cats, ser, tg, at, arts, usr, hp, nt, revs] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.id)),
    db.select().from(series).orderBy(asc(series.id)),
    db.select().from(tags).orderBy(asc(tags.id)),
    db.select().from(articleTags).orderBy(asc(articleTags.articleId), asc(articleTags.tagId)),
    db.select().from(articles).orderBy(asc(articles.id)),
    db.select().from(users).orderBy(asc(users.id)),
    db.select().from(homepage),
    db.select().from(notes).orderBy(asc(notes.id)),
    withRevisions ? db.select().from(revisions).orderBy(asc(revisions.id)) : Promise.resolve([]),
  ]);
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt: new Date().toISOString(),
    includes: { revisions: withRevisions },
    counts: { articles: arts.length, categories: cats.length, series: ser.length, tags: tg.length, users: usr.length, notes: nt.length, revisions: revs.length },
    data: {
      categories: cats,
      series: ser,
      tags: tg,
      articleTags: at,
      articles: arts,
      users: usr.map(safeUser),
      homepage: hp,
      notes: nt,
      revisions: revs,
    },
  };
}

/** Daftar berita untuk dibuka di spreadsheet. */
export async function articlesCsvRows() {
  const db = await getDb();
  return db.execute(sql`
    select a.id, a.title, a.status, a.kind, c.name as category, u.name as author, s.title as series,
           a.published_at as "publishedAt", a.updated_at as "updatedAt", a.views,
           ('/berita/' || a.slug) as path
    from articles a
    left join categories c on c.id = a.category_id
    left join users u on u.id = a.author_id
    left join series s on s.id = a.series_id
    order by a.id
  `);
}

export async function backupCounts() {
  const db = await getDb();
  const [a] = await db.select({ n: sql<number>`count(*)::int` }).from(articles);
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(revisions);
  const [w] = await db.select({ n: sql<number>`count(*)::int` }).from(articles).where(eq(articles.status, "terbit"));
  return { articles: a?.n ?? 0, published: w?.n ?? 0, revisions: r?.n ?? 0 };
}
