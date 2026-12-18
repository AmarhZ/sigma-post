import type { Metadata } from "next";
import Link from "next/link";
import { requirePermission } from "@/lib/auth";
import { listSeriesAdmin } from "@/lib/series-store";
import { DESC_MAX, TITLE_MAX } from "@/lib/series";
import { flash } from "@/lib/messages";
import { Flash } from "@/components/Flash";
import { editSeries, makeSeries, removeSeries } from "./actions";

export const metadata: Metadata = { title: "Liputan khusus" };
export const dynamic = "force-dynamic";

export default async function Liputan({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string }> }) {
  await requirePermission("series");
  const sp = await searchParams;
  const rows = await listSeriesAdmin();
  return (
    <>
      <h1>Liputan khusus</h1>
      <p className="lede">
        Kumpulan berita tentang satu peristiwa atau tema yang berjalan lama. Berita dimasukkan ke liputan lewat kolom Liputan khusus di editor. Pembaca melihatnya di /liputan, dengan berita diurutkan dari yang paling lama supaya enak dibaca berurutan.
      </p>
      <Flash f={flash(sp)} />

      <form action={makeSeries} className="series-form">
        <div className="field">
          <label htmlFor="s-title">Judul liputan</label>
          <input id="s-title" name="title" type="text" required minLength={3} maxLength={TITLE_MAX} autoComplete="off" />
        </div>
        <div className="field">
          <label htmlFor="s-desc">Deskripsi singkat (opsional)</label>
          <textarea id="s-desc" name="description" rows={3} maxLength={DESC_MAX} />
          <span className="hint">Tampil di halaman liputan dan di hasil pencarian Google. Maksimal {DESC_MAX} karakter.</span>
        </div>
        <button className="btn" type="submit">Buat liputan</button>
      </form>

      <h2>Semua liputan ({rows.length})</h2>
      {rows.length === 0 ? (
        <p className="hint">Belum ada liputan khusus.</p>
      ) : (
        <ul className="reports">
          {rows.map((r) => (
            <li key={r.id}>
              <div className="report-head">
                <strong>{r.title}</strong>
                <span className="meta">{r.published} terbit dari {r.total} berita</span>
              </div>
              <p className="meta">
                {r.published > 0 ? <Link href={`/liputan/${r.slug}`}>/liputan/{r.slug}</Link> : <>/liputan/{r.slug} (belum tampil: belum ada berita terbit)</>}
              </p>
              <details>
                <summary>Ubah atau hapus</summary>
                <form action={editSeries} className="series-form">
                  <input type="hidden" name="id" value={r.id} />
                  <div className="field">
                    <label htmlFor={`t-${r.id}`}>Judul</label>
                    <input id={`t-${r.id}`} name="title" type="text" required minLength={3} maxLength={TITLE_MAX} defaultValue={r.title} />
                  </div>
                  <div className="field">
                    <label htmlFor={`d-${r.id}`}>Deskripsi</label>
                    <textarea id={`d-${r.id}`} name="description" rows={3} maxLength={DESC_MAX} defaultValue={r.description} />
                    <span className="hint">Alamat /liputan/{r.slug} tidak berubah walau judul diganti.</span>
                  </div>
                  <button className="btn small" type="submit">Simpan</button>
                </form>
                <form action={removeSeries} className="report-actions">
                  <input type="hidden" name="id" value={r.id} />
                  <button className="btn danger small" type="submit">Hapus liputan</button>
                  <span className="hint">Beritanya tetap ada, hanya dilepas dari liputan ini.</span>
                </form>
              </details>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
