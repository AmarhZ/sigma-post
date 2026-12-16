import { desc, eq, or, sql, type SQL } from "drizzle-orm";
import { getDb } from "./db";
import { articleReports, articleTags, articles, categories, tags, users } from "./schema";
import { HIT_START, HIT_STOP, articleIdFrom, likePattern } from "./admin-search";
import { prefixQuery, searchTokens } from "./queries";

const LIMIT = 40;

// Sama dengan ungkapan di queries.ts dan indeks articles_fts_idx.
const vector = sql`(setweight(to_tsvector('simple', ${articles.title}), 'A') || setweight(to_tsvector('simple', ${articles.summary}), 'B') || setweight(to_tsvector('simple', ${articles.body}), 'C'))`;

/**
 * Berita semua status: nomor, teks penuh (judul, ringkasan, isi) dengan awalan kata, potongan judul atau alamat,
 * nama penulis, atau nama topik. Hasil diurutkan: judul memuat frasa lebih dulu, lalu relevansi, lalu yang terbaru diubah.
 */
export async function searchArticles(q: string) {
  const db = await getDb();
  const tokens = searchTokens(q);
  const phrase = q.trim();
  const like = likePattern(phrase);
  const tsq = tokens.length ? sql`to_tsquery('simple', ${prefixQuery(tokens)})` : null;
  const id = articleIdFrom(q);

  const conds: SQL[] = [sql`${articles.title} ilike ${like}`, sql`${articles.slug} ilike ${like}`, sql`${users.name} ilike ${like}`];
  conds.push(sql`exists (select 1 from ${articleTags} join ${tags} on ${tags.id} = ${articleTags.tagId} where ${articleTags.articleId} = ${articles.id} and ${tags.name} ilike ${like})`);
  if (tsq) conds.push(sql`${vector} @@ ${tsq}`);
  if (id !== null) conds.push(eq(articles.id, id));

  const rank = tsq ? sql`ts_rank_cd(${vector}, ${tsq})` : sql`0::real`; // "0::real" e bukan "0": angka bulat di ORDER BY dibaca sebagai nomor kolom
  const headline = tsq
    ? sql<string>`ts_headline('simple', ${articles.body}, ${tsq}, ${`StartSel=${HIT_START}, StopSel=${HIT_STOP}, MaxFragments=1, MaxWords=22, MinWords=10`})`
    : sql<string>`left(${articles.body}, 160)`;

  return db
    .select({
      id: articles.id,
      title: articles.title,
      status: articles.status,
      updatedAt: articles.updatedAt,
      categoryName: categories.name,
      authorName: users.name,
      snippet: headline,
    })
    .from(articles)
    .leftJoin(categories, eq(articles.categoryId, categories.id))
    .leftJoin(users, eq(articles.authorId, users.id))
    .where(or(...conds))
    .orderBy(sql`(case when ${articles.title} ilike ${like} then 0 else 1 end)`, desc(rank), desc(articles.updatedAt))
    .limit(LIMIT);
}

export async function searchReports(q: string) {
  const db = await getDb();
  const like = likePattern(q.trim());
  return db
    .select({ id: articleReports.id, articleId: articleReports.articleId, title: articles.title, message: articleReports.message, status: articleReports.status, createdAt: articleReports.createdAt })
    .from(articleReports)
    .innerJoin(articles, eq(articleReports.articleId, articles.id))
    .where(or(sql`${articleReports.message} ilike ${like}`, sql`${articleReports.contact} ilike ${like}`))
    .orderBy(desc(articleReports.createdAt))
    .limit(10);
}

export async function searchUsers(q: string) {
  const db = await getDb();
  const like = likePattern(q.trim());
  return db
    .select({ id: users.id, name: users.name, email: users.email, role: users.role, active: users.active })
    .from(users)
    .where(or(sql`${users.name} ilike ${like}`, sql`${users.email} ilike ${like}`))
    .orderBy(users.name)
    .limit(10);
}
