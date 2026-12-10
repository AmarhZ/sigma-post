import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { articles } from "@/lib/schema";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return new Response(null, { status: 400 });
  try {
    const db = await getDb();
    await db
      .update(articles)
      .set({ views: sql`${articles.views} + 1` })
      .where(and(eq(articles.id, id), eq(articles.status, "terbit")));
  } catch {
    // Hitungan baca tidak boleh membuat halaman gagal; satu hitungan yang terlewat tidak berarti.
  }
  return new Response(null, { status: 204 });
}
