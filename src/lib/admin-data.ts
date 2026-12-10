import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { getDb } from "./db";
import { articles, categories, notifications, users } from "./schema";

export async function unreadCount(userId: number): Promise<number> {
  const db = await getDb();
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
  return r?.n ?? 0;
}

export async function adminList(status?: string) {
  const db = await getDb();
  const q = db
    .select({
      id: articles.id,
      title: articles.title,
      status: articles.status,
      updatedAt: articles.updatedAt,
      scheduledAt: articles.scheduledAt,
      categoryName: categories.name,
      authorName: users.name,
    })
    .from(articles)
    .leftJoin(categories, eq(articles.categoryId, categories.id))
    .leftJoin(users, eq(articles.authorId, users.id));
  return (status ? q.where(eq(articles.status, status)) : q).orderBy(desc(articles.updatedAt)).limit(100);
}

export async function statusCounts(): Promise<Record<string, number>> {
  const db = await getDb();
  const rows = await db
    .select({ status: articles.status, n: sql<number>`count(*)::int` })
    .from(articles)
    .groupBy(articles.status);
  return Object.fromEntries(rows.map((r) => [r.status, r.n]));
}
