import type { Metadata } from "next";
import { desc, eq } from "drizzle-orm";
import { requirePermission } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { articles, homepage } from "@/lib/schema";
import { flash } from "@/lib/messages";
import { Flash } from "@/components/Flash";
import { saveHomepage } from "../../actions";

export const metadata: Metadata = { title: "Atur beranda" };

export default async function AturBeranda({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string }> }) {
  const sp = await searchParams;
  await requirePermission("homepage");
  const db = await getDb();
  const [cfg] = await db.select().from(homepage).where(eq(homepage.id, 1)).limit(1);
  const pub = await db
    .select({ id: articles.id, title: articles.title })
    .from(articles)
    .where(eq(articles.status, "terbit"))
    .orderBy(desc(articles.publishedAt))
    .limit(100);
  const picks = [...(cfg?.picks ?? [])];
  while (picks.length < 4) picks.push(0);
  return (
    <>
      <h1>Atur beranda</h1>
      <p className="lede">Hanya berita yang sudah terbit bisa dipilih. Perubahan langsung tampil di beranda setelah disimpan.</p>
      <Flash f={flash(sp)} />
      {pub.length < 5 ? (
        <div className="state" role="status">
          <h2>Belum cukup berita terbit</h2>
          <p>Pilihan Redaksi butuh 4 berita berbeda dan berita utama butuh 1 lagi. Terbitkan minimal 5 berita dulu. Saat ini ada {pub.length}.</p>
        </div>
      ) : (
        <form action={saveHomepage} style={{ maxWidth: 640 }}>
          <div className="field">
            <label htmlFor="featuredId">Berita utama</label>
            <select id="featuredId" name="featuredId" defaultValue={cfg?.featuredId ?? ""}>
              <option value="">Otomatis: berita terbit paling baru</option>
              {pub.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
            </select>
          </div>
          <div className="field">
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input id="tickerOn" name="tickerOn" type="checkbox" defaultChecked={cfg?.tickerOn ?? true} style={{ width: 24, height: 24 }} />
              <label htmlFor="tickerOn">Tampilkan label pembaruan di atas berita utama</label>
            </div>
          </div>
          <div className="field">
            <label htmlFor="tickerText">Teks label</label>
            <input id="tickerText" name="tickerText" type="text" maxLength={120} defaultValue={cfg?.tickerText ?? "Terkini"} />
            <span className="hint">Maksimal 120 karakter. Di sebelahnya tampil judul berita terbaru berikutnya.</span>
          </div>
          <fieldset>
            <legend className="label" style={{ marginBottom: 8 }}>Pilihan Redaksi (tepat 4 berita berbeda)</legend>
            {picks.slice(0, 4).map((id, i) => (
              <div className="field" key={i}>
                <label htmlFor={`pick${i}`}>Slot {i + 1}</label>
                <select id={`pick${i}`} name="pick" required defaultValue={id || ""}>
                  <option value="" disabled>Pilih berita</option>
                  {pub.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
                </select>
              </div>
            ))}
          </fieldset>
          <button className="btn" type="submit">Simpan pengaturan beranda</button>
        </form>
      )}
    </>
  );
}
