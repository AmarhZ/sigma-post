import { eq } from "drizzle-orm";
import { getUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { articles } from "@/lib/schema";
import { canEditArticle } from "@/lib/permissions";

export const dynamic = "force-dynamic";

const LOCK_MS = 5 * 60 * 1000;
const json = (body: unknown, status = 200) => Response.json(body, { status });

/**
 * Simpan otomatis: hanya judul, ringkasan, dan isi, hanya untuk draf dan berita dalam review.
 * Tidak membuat revisi (revisi dibuat saat Simpan) dan tidak menyentuh slug, status, foto, atau jadwal.
 * Berita terbit tidak pernah diubah dari sini supaya setengah ketikan tidak tampil ke pembaca.
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return json({ error: "Asal permintaan tidak sah." }, 403);

  const user = await getUser();
  if (!user) return json({ error: "Sesi berakhir. Masuk lagi." }, 401);

  const id = Number((await params).id);
  if (!Number.isInteger(id)) return json({ error: "Berita tidak ditemukan." }, 404);

  let data: { title?: unknown; summary?: unknown; body?: unknown; since?: unknown };
  try {
    data = await req.json();
  } catch {
    return json({ error: "Permintaan tidak bisa dibaca." }, 400);
  }
  if (typeof data.title !== "string" || typeof data.summary !== "string" || typeof data.body !== "string" || typeof data.since !== "number") {
    return json({ error: "Isian tidak lengkap." }, 400);
  }

  const db = await getDb();
  const [a] = await db.select().from(articles).where(eq(articles.id, id)).limit(1);
  if (!a) return json({ error: "Berita tidak ditemukan." }, 404);
  if (!canEditArticle(user.role, user.id, a.authorId)) return json({ error: "Anda tidak boleh mengedit berita ini." }, 403);
  if (a.status !== "draf" && a.status !== "review") return json({ error: "Berita yang sudah terbit tidak disimpan otomatis. Tekan Simpan." }, 409);
  if (a.lockedBy && a.lockedBy !== user.id && a.lockedAt && Date.now() - a.lockedAt.getTime() < LOCK_MS) {
    return json({ error: "Berita sedang dikunci orang lain." }, 409);
  }
  // Perubahan dari tempat lain sejak halaman ini dimuat: jangan menimpa diam-diam.
  if (a.updatedAt.getTime() !== data.since) return json({ error: "Berita ini sudah diubah di tempat lain. Muat ulang halaman." }, 409);

  const updatedAt = new Date();
  await db
    .update(articles)
    .set({ title: data.title.slice(0, 200), summary: data.summary.slice(0, 400), body: data.body.slice(0, 20000), updatedAt })
    .where(eq(articles.id, id));
  return json({ ok: true, updatedAt: updatedAt.getTime() });
}
