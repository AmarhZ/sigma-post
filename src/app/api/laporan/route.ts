import { validateReport } from "@/lib/reports";
import { createReport } from "@/lib/report-store";
import { clientIp, publicLimited } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

/** Laporan kesalahan dari pembaca. Terbuka untuk umum, jadi dibatasi: asal permintaan, ukuran, jebakan bot, dan laju. */
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin || new URL(origin).host !== req.headers.get("host")) return json({ error: "Asal permintaan tidak sah." }, 403);
  if (Number(req.headers.get("content-length") ?? 0) > 8 * 1024) return json({ error: "Kiriman terlalu besar." }, 413);

  let body: Record<string, unknown>;
  try {
    const raw = await req.json();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("bentuk");
    body = raw as Record<string, unknown>;
  } catch {
    return json({ error: "Permintaan tidak bisa dibaca." }, 400);
  }

  // Kolom jebakan yang tersembunyi bagi manusia. Bot yang mengisinya dikira berhasil, tanpa disimpan.
  if (typeof body.website === "string" && body.website.trim() !== "") return json({ ok: true }, 201);

  const articleId = Number(body.articleId);
  if (!Number.isInteger(articleId) || articleId <= 0) return json({ error: "Berita tidak ditemukan." }, 404);

  const v = validateReport({ kind: body.kind, message: body.message, contact: body.contact });
  if (!v.ok) return json({ error: v.error }, 422);

  const ip = await clientIp();
  const limited = await publicLimited([
    { key: `laporan-ip:${ip}`, max: 3 },
    { key: `laporan-berita:${articleId}`, max: 6 },
  ]);
  if (limited) return json({ error: "Terlalu banyak laporan dalam waktu singkat. Coba lagi beberapa menit lagi." }, 429);

  try {
    const saved = await createReport(articleId, v.value);
    if (!saved) return json({ error: "Berita tidak ditemukan." }, 404);
  } catch (e) {
    console.error("Laporan gagal disimpan", e);
    return json({ error: "Laporan belum terkirim. Coba lagi." }, 500);
  }
  return json({ ok: true }, 201);
}
