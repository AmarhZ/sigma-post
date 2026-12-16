import { and, desc, eq, inArray, lt, sql } from "drizzle-orm";
import { getDb } from "./db";
import { articleReports, articles, users } from "./schema";
import { RETENTION_DAYS, type Clean, type Status } from "./reports";

export async function createReport(articleId: number, r: Clean): Promise<boolean> {
  const db = await getDb();
  // Hanya berita yang sedang tayang yang bisa dilaporkan.
  const [a] = await db.select({ id: articles.id }).from(articles).where(and(eq(articles.id, articleId), eq(articles.status, "terbit"))).limit(1);
  if (!a) return false;
  await db.insert(articleReports).values({ articleId, kind: r.kind, message: r.message, contact: r.contact });
  return true;
}

export async function newReportCount(): Promise<number> {
  const db = await getDb();
  const [r] = await db.select({ n: sql<number>`count(*)::int` }).from(articleReports).where(eq(articleReports.status, "baru"));
  return r?.n ?? 0;
}

export async function listReports(status: Status, limit: number, offset: number) {
  const db = await getDb();
  const where = eq(articleReports.status, status);
  const [rows, [{ n }]] = await Promise.all([
    db
      .select({
        id: articleReports.id,
        articleId: articleReports.articleId,
        title: articles.title,
        slug: articles.slug,
        kind: articleReports.kind,
        message: articleReports.message,
        contact: articleReports.contact,
        status: articleReports.status,
        handledAt: articleReports.handledAt,
        handledByName: users.name,
        createdAt: articleReports.createdAt,
      })
      .from(articleReports)
      .innerJoin(articles, eq(articleReports.articleId, articles.id))
      .leftJoin(users, eq(articleReports.handledBy, users.id))
      .where(where)
      .orderBy(status === "baru" ? articleReports.createdAt : desc(articleReports.handledAt), desc(articleReports.id))
      .limit(limit)
      .offset(offset),
    db.select({ n: sql<number>`count(*)::int` }).from(articleReports).where(where),
  ]);
  return { rows, total: n };
}

export async function counts(): Promise<Record<Status, number>> {
  const db = await getDb();
  const rows = await db
    .select({ status: articleReports.status, n: sql<number>`count(*)::int` })
    .from(articleReports)
    .groupBy(articleReports.status);
  const out: Record<Status, number> = { baru: 0, selesai: 0, ditolak: 0 };
  for (const r of rows) if (r.status in out) out[r.status as Status] = r.n;
  return out;
}

/** Menandai laporan yang masih baru. Mengembalikan data artikelnya untuk log audit, atau null bila sudah ditangani atau tidak ada. */
export async function handleReport(id: number, status: "selesai" | "ditolak", userId: number) {
  const db = await getDb();
  const rows = await db
    .update(articleReports)
    .set({ status, handledBy: userId, handledAt: new Date() })
    .where(and(eq(articleReports.id, id), eq(articleReports.status, "baru")))
    .returning({ articleId: articleReports.articleId });
  return rows[0] ?? null;
}

/** Menghapus laporan yang sudah ditangani lebih dari RETENTION_DAYS hari lalu (dan emailnya ikut hilang). */
export async function purgeOldReports(now = new Date()): Promise<number> {
  const db = await getDb();
  const cutoff = new Date(now.getTime() - RETENTION_DAYS * 86_400_000);
  const gone = await db
    .delete(articleReports)
    .where(and(inArray(articleReports.status, ["selesai", "ditolak"]), lt(articleReports.handledAt, cutoff)))
    .returning({ id: articleReports.id });
  return gone.length;
}
