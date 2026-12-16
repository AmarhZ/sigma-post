import { and, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { getDb } from "./db";
import { audit } from "./audit";
import { articleTags, articles, categories, homepage, tags, users } from "./schema";

export type Card = {
  id: number;
  slug: string;
  title: string;
  summary: string;
  kind: string;
  imageUrl: string;
  imageThumbUrl: string;
  imageWidth: number;
  imageHeight: number;
  imageAlt: string;
  publishedAt: Date | null;
  categorySlug: string | null;
  categoryName: string | null;
  authorName: string | null;
};

const cardFields = {
  id: articles.id,
  slug: articles.slug,
  title: articles.title,
  summary: articles.summary,
  kind: articles.kind,
  imageUrl: articles.imageUrl,
  imageThumbUrl: articles.imageThumbUrl,
  imageWidth: articles.imageWidth,
  imageHeight: articles.imageHeight,
  imageAlt: articles.imageAlt,
  publishedAt: articles.publishedAt,
  categorySlug: categories.slug,
  categoryName: categories.name,
  authorName: users.name,
};

const live = eq(articles.status, "terbit");

/** Berita terjadwal yang waktunya tiba diterbitkan saat ada yang membuka situs, dan oleh cron. */
export async function publishDue(): Promise<number> {
  const db = await getDb();
  const rows = await db
    .update(articles)
    .set({ status: "terbit", publishedAt: sql`${articles.scheduledAt}`, updatedAt: new Date() })
    .where(and(eq(articles.status, "terjadwal"), sql`${articles.scheduledAt} <= now()`))
    .returning({ id: articles.id, title: articles.title });
  for (const r of rows) await audit(null, "artikel", "terbit-terjadwal", { type: "artikel", id: r.id }, r.title);
  return rows.length;
}

// Mengembalikan fungsi supaya query builder (yang bisa di-await) tidak ikut terselesaikan oleh async.
async function base() {
  const db = await getDb();
  return () =>
    db
      .select(cardFields)
      .from(articles)
      .leftJoin(categories, eq(articles.categoryId, categories.id))
      .leftJoin(users, eq(articles.authorId, users.id));
}

export async function latest(limit: number, excludeIds: number[] = [], kind?: string): Promise<Card[]> {
  const conds: SQL[] = [live];
  if (excludeIds.length) conds.push(sql`${articles.id} not in (${sql.join(excludeIds.map((i) => sql`${i}`), sql`, `)})`);
  if (kind) conds.push(eq(articles.kind, kind));
  return (await base())().where(and(...conds)).orderBy(desc(articles.publishedAt)).limit(limit);
}

export async function byCategory(slug: string, limit: number, offset = 0, excludeIds: number[] = []): Promise<Card[]> {
  const conds: SQL[] = [live, eq(categories.slug, slug)];
  if (excludeIds.length) conds.push(sql`${articles.id} not in (${sql.join(excludeIds.map((i) => sql`${i}`), sql`, `)})`);
  return (await base())().where(and(...conds)).orderBy(desc(articles.publishedAt)).limit(limit).offset(offset);
}

export async function countByCategory(slug: string | null): Promise<number> {
  const db = await getDb();
  const q = db
    .select({ n: sql<number>`count(*)::int` })
    .from(articles)
    .leftJoin(categories, eq(articles.categoryId, categories.id));
  const [r] = await q.where(slug ? and(live, eq(categories.slug, slug)) : live);
  return r?.n ?? 0;
}

export async function listLatestPage(limit: number, offset: number): Promise<Card[]> {
  return (await base())().where(live).orderBy(desc(articles.publishedAt)).limit(limit).offset(offset);
}

export async function popular(limit: number): Promise<Card[]> {
  return (await base())()
    .where(and(live, sql`${articles.views} > 0`))
    .orderBy(desc(articles.views), desc(articles.publishedAt))
    .limit(limit);
}

export async function categoriesList() {
  const db = await getDb();
  return db.select().from(categories).orderBy(categories.position);
}

export async function categoryBySlug(slug: string) {
  const db = await getDb();
  const [c] = await db.select().from(categories).where(eq(categories.slug, slug)).limit(1);
  return c ?? null;
}

export async function articleBySlug(slug: string) {
  const db = await getDb();
  const [row] = await db
    .select({
      a: articles,
      categorySlug: categories.slug,
      categoryName: categories.name,
      authorName: users.name,
    })
    .from(articles)
    .leftJoin(categories, eq(articles.categoryId, categories.id))
    .leftJoin(users, eq(articles.authorId, users.id))
    .where(and(eq(articles.slug, slug), live))
    .limit(1);
  return row ?? null;
}

export async function related(categorySlug: string | null, excludeId: number, limit: number): Promise<Card[]> {
  if (!categorySlug) return [];
  return (await base())()
    .where(and(live, eq(categories.slug, categorySlug), sql`${articles.id} <> ${excludeId}`))
    .orderBy(desc(articles.publishedAt))
    .limit(limit);
}

/** Kata dari kolom pencarian: huruf dan angka saja, maksimal 8. Aman dimasukkan ke tsquery. */
export function searchTokens(q: string): string[] {
  return (q.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).slice(0, 8);
}

/** Setiap kata dicocokkan sebagai awalan ("pemil" menemukan "pemilu"), semuanya harus ada. */
export function prefixQuery(tokens: string[]): string {
  return tokens.map((t) => `${t}:*`).join(" & ");
}

// Ungkapan ini harus sama persis dengan indeks articles_fts_idx (migrasi 0004) supaya indeks dipakai.
const vector = sql`(setweight(to_tsvector('simple', ${articles.title}), 'A') || setweight(to_tsvector('simple', ${articles.summary}), 'B') || setweight(to_tsvector('simple', ${articles.body}), 'C'))`;
/** Kemiripan kata pencarian dengan potongan judul mana pun; menangkap salah ketik ("pemilhu"). */
const TYPO_MIN = 0.45;

export async function search(q: string, opts: { category?: string; sort: "relevan" | "terbaru"; limit: number; offset: number }) {
  const tokens = searchTokens(q);
  if (!tokens.length) return { total: 0, rows: [] as Card[], similar: false };
  const tsq = sql`to_tsquery('simple', ${prefixQuery(tokens)})`;
  const typo = sql`word_similarity(${tokens.join(" ")}, ${articles.title})`;
  const db = await getDb();

  async function run(match: SQL, score: SQL) {
    const conds: SQL[] = [live, match];
    if (opts.category) conds.push(eq(categories.slug, opts.category));
    const where = and(...conds);
    const [{ n }] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(articles)
      .leftJoin(categories, eq(articles.categoryId, categories.id))
      .where(where);
    if (n === 0) return { total: 0, rows: [] as Card[] };
    const rows = await (await base())()
      .where(where)
      .orderBy(...(opts.sort === "relevan" ? [desc(score), desc(articles.publishedAt)] : [desc(articles.publishedAt)]))
      .limit(opts.limit)
      .offset(opts.offset);
    return { total: n, rows };
  }

  // Jalur utama: teks penuh berbobot (judul > ringkasan > isi), memakai indeks articles_fts_idx.
  const exact = await run(sql`${vector} @@ ${tsq}`, sql`ts_rank_cd(${vector}, ${tsq})`);
  if (exact.total > 0) return { ...exact, similar: false };
  // Cadangan hanya bila tidak ada hasil: judul yang mirip, untuk menolong salah ketik.
  const near = await run(sql`${typo} >= ${TYPO_MIN}`, typo);
  return { ...near, similar: near.total > 0 };
}

export async function homepageData() {
  const db = await getDb();
  const [cfg] = await db.select().from(homepage).where(eq(homepage.id, 1)).limit(1);
  const picksIds = cfg?.picks ?? [];
  let featured: Card | null = null;
  if (cfg?.featuredId) {
    [featured] = await (await base())().where(and(live, eq(articles.id, cfg.featuredId))).limit(1);
  }
  if (!featured) [featured] = await latest(1);
  let picks: Card[] = [];
  if (picksIds.length) {
    const rows = await (await base())().where(and(live, inArray(articles.id, picksIds)));
    picks = picksIds.map((id) => rows.find((r) => r.id === id)).filter((r): r is Card => !!r);
  }
  return {
    featured: featured ?? null,
    tickerOn: cfg?.tickerOn ?? true,
    tickerText: cfg?.tickerText ?? "Terkini",
    picks,
  };
}

/** Daftar berita terbit untuk sitemap dan umpan RSS. */
export async function publishedForFeeds(limit: number) {
  const db = await getDb();
  return db
    .select({
      slug: articles.slug,
      title: articles.title,
      summary: articles.summary,
      publishedAt: articles.publishedAt,
      updatedAt: articles.updatedAt,
      categoryName: categories.name,
      authorName: users.name,
    })
    .from(articles)
    .leftJoin(categories, eq(articles.categoryId, categories.id))
    .leftJoin(users, eq(articles.authorId, users.id))
    .where(live)
    .orderBy(desc(articles.publishedAt))
    .limit(limit);
}

// ---------- Topik, penulis, koreksi ----------

export async function tagBySlug(slug: string) {
  const db = await getDb();
  const [t] = await db.select().from(tags).where(eq(tags.slug, slug)).limit(1);
  return t ?? null;
}

const inTag = (slug: string) => and(live, eq(tags.slug, slug));

export async function byTag(slug: string, limit: number, offset: number): Promise<Card[]> {
  return (await base())()
    .innerJoin(articleTags, eq(articleTags.articleId, articles.id))
    .innerJoin(tags, eq(articleTags.tagId, tags.id))
    .where(inTag(slug))
    .orderBy(desc(articles.publishedAt))
    .limit(limit)
    .offset(offset);
}

export async function countByTag(slug: string): Promise<number> {
  const db = await getDb();
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(articles)
    .innerJoin(articleTags, eq(articleTags.articleId, articles.id))
    .innerJoin(tags, eq(articleTags.tagId, tags.id))
    .where(inTag(slug));
  return r?.n ?? 0;
}

/** Penulis publik: hanya nama dan profil singkat. Email dan peran tidak pernah ikut. */
export async function authorById(id: number) {
  const db = await getDb();
  const [u] = await db.select({ id: users.id, name: users.name, bio: users.bio }).from(users).where(eq(users.id, id)).limit(1);
  return u ?? null;
}

export async function byAuthor(id: number, limit: number, offset: number): Promise<Card[]> {
  return (await base())().where(and(live, eq(articles.authorId, id))).orderBy(desc(articles.publishedAt)).limit(limit).offset(offset);
}

export async function countByAuthor(id: number): Promise<number> {
  const db = await getDb();
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(articles).where(and(live, eq(articles.authorId, id)));
  return r?.n ?? 0;
}

const corrected = and(live, sql`${articles.correctionNote} <> ''`);

export async function corrections(limit: number, offset: number) {
  const db = await getDb();
  return db
    .select({
      slug: articles.slug,
      title: articles.title,
      note: articles.correctionNote,
      at: sql<Date>`coalesce(${articles.correctionAt}, ${articles.updatedAt})`,
      categoryName: categories.name,
    })
    .from(articles)
    .leftJoin(categories, eq(articles.categoryId, categories.id))
    .where(corrected)
    .orderBy(desc(sql`coalesce(${articles.correctionAt}, ${articles.updatedAt})`))
    .limit(limit)
    .offset(offset);
}

export async function countCorrections(): Promise<number> {
  const db = await getDb();
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(articles).where(corrected);
  return r?.n ?? 0;
}

export async function topicsForSitemap() {
  const db = await getDb();
  return db
    .selectDistinct({ slug: tags.slug })
    .from(tags)
    .innerJoin(articleTags, eq(articleTags.tagId, tags.id))
    .innerJoin(articles, eq(articleTags.articleId, articles.id))
    .where(live);
}

export async function authorsForSitemap() {
  const db = await getDb();
  return db.selectDistinct({ id: articles.authorId }).from(articles).where(and(live, sql`${articles.authorId} is not null`));
}
