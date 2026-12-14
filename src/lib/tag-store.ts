import { and, asc, eq, inArray, notInArray } from "drizzle-orm";
import { getDb } from "./db";
import { articleTags, tags } from "./schema";
import type { TagInput } from "./tags";

/**
 * Menyamakan tag sebuah berita dengan daftar yang diminta. Tanpa transaksi (driver HTTP Neon tidak mendukungnya),
 * jadi urutannya dipilih supaya kegagalan di tengah tidak menghapus tag lama: tambah dulu, baru buang yang tidak diminta.
 */
export async function syncTags(articleId: number, wanted: TagInput[]): Promise<void> {
  const db = await getDb();
  if (!wanted.length) {
    await db.delete(articleTags).where(eq(articleTags.articleId, articleId));
    return;
  }
  await db.insert(tags).values(wanted).onConflictDoNothing({ target: tags.slug });
  const rows = await db.select({ id: tags.id }).from(tags).where(inArray(tags.slug, wanted.map((w) => w.slug)));
  const ids = rows.map((r) => r.id);
  await db.insert(articleTags).values(ids.map((tagId) => ({ articleId, tagId }))).onConflictDoNothing();
  await db.delete(articleTags).where(and(eq(articleTags.articleId, articleId), notInArray(articleTags.tagId, ids)));
}

export async function tagsOfArticle(articleId: number): Promise<{ slug: string; name: string }[]> {
  const db = await getDb();
  return db
    .select({ slug: tags.slug, name: tags.name })
    .from(articleTags)
    .innerJoin(tags, eq(articleTags.tagId, tags.id))
    .where(eq(articleTags.articleId, articleId))
    .orderBy(asc(tags.name));
}

export async function allTagNames(): Promise<string[]> {
  const db = await getDb();
  return (await db.select({ name: tags.name }).from(tags).orderBy(asc(tags.name)).limit(500)).map((r) => r.name);
}
