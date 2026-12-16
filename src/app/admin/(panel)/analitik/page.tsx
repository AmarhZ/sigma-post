import type { Metadata } from "next";
import Link from "next/link";
import { requirePermission } from "@/lib/auth";
import { loadAnalytics } from "@/lib/analytics-store";
import { RANGES, SOURCES, changePercent, parseRange } from "@/lib/analytics";
import { DailyChart } from "./DailyChart";

export const metadata: Metadata = { title: "Analitik" };
export const dynamic = "force-dynamic";

const nf = new Intl.NumberFormat("id-ID");

/** Batang mendatar dengan label langsung: satu warna, urut dari terbesar. Angka dan persen juga tertulis sebagai teks. */
function HBars({ rows, total }: { rows: { label: string; views: number }[]; total: number }) {
  const max = Math.max(...rows.map((r) => r.views), 1);
  return (
    <ul className="hbars">
      {rows.map((r) => (
        <li key={r.label}>
          <span className="hbar-label">{r.label}</span>
          <span className="hbar-track" aria-hidden="true"><span className="hbar-fill" style={{ width: `${Math.max((r.views / max) * 100, 1.5)}%` }} /></span>
          <span className="hbar-value">{nf.format(r.views)} <span className="meta">({total ? Math.round((r.views / total) * 100) : 0}%)</span></span>
        </li>
      ))}
    </ul>
  );
}

export default async function Analitik({ searchParams }: { searchParams: Promise<{ rentang?: string }> }) {
  await requirePermission("analytics");
  const range = parseRange((await searchParams).rentang);
  const a = await loadAnalytics(range);
  const change = changePercent(a.total, a.previousTotal);
  const avg = a.total / range;
  const sourceRows = SOURCES.map((s) => ({ label: s.label, views: a.sources.find((x) => x.source === s.id)?.views ?? 0 }))
    .filter((r) => r.views > 0)
    .sort((x, y) => y.views - x.views);

  return (
    <>
      <h1>Analitik pembaca</h1>
      <p className="lede">
        Jumlah kunjungan ke halaman berita, bukan jumlah orang. Robot tidak dihitung. Yang disimpan hanya hitungan per berita, per hari (zona Jakarta), dan jenis sumbernya: tanpa alamat IP, tanpa pengenal pengunjung.
      </p>
      <nav className="audit-filter" aria-label="Rentang waktu">
        {RANGES.map((r) => (
          <Link key={r} href={`/admin/analitik?rentang=${r}`} aria-current={r === range ? "true" : undefined}>{r} hari</Link>
        ))}
      </nav>

      <section aria-label="Ringkasan" className="stat-row">
        <div className="stat">
          <span className="stat-n">{nf.format(a.total)}</span>
          <span className="stat-l">Kunjungan {range} hari terakhir</span>
        </div>
        <div className="stat">
          <span className="stat-n">{nf.format(a.today)}</span>
          <span className="stat-l">Hari ini</span>
        </div>
        <div className="stat">
          <span className="stat-n">{nf.format(Math.round(avg))}</span>
          <span className="stat-l">Rata-rata per hari</span>
        </div>
        <div className="stat">
          <span className="stat-n">{change === null ? "Belum ada" : `${change > 0 ? "Naik" : change < 0 ? "Turun" : "Sama"}${change === 0 ? "" : ` ${Math.abs(change)}%`}`}</span>
          <span className="stat-l">{change === null ? `pembanding ${range} hari sebelumnya` : `dibanding ${range} hari sebelumnya (${nf.format(a.previousTotal)})`}</span>
        </div>
      </section>

      {a.total === 0 ? (
        <p className="hint" style={{ marginTop: 24 }}>
          Belum ada kunjungan tercatat pada rentang ini. Hitungan harian mulai terkumpul sejak fitur ini aktif, jadi angka di sini akan mengisi seiring pembaca membuka berita.
        </p>
      ) : (
        <>
          <h2 className="sec">Kunjungan per hari</h2>
          <DailyChart days={a.days} />
          <details className="chart-table">
            <summary>Lihat data per hari sebagai tabel</summary>
            <table className="audit-table">
              <thead><tr><th scope="col">Tanggal</th><th scope="col" className="num">Kunjungan</th></tr></thead>
              <tbody>
                {[...a.days].reverse().map((d) => (
                  <tr key={d.day}><td>{d.day}</td><td className="num">{nf.format(d.views)}</td></tr>
                ))}
              </tbody>
            </table>
          </details>

          <h2 className="sec">Berita terbanyak dibaca</h2>
          <table className="audit-table">
            <thead><tr><th scope="col">Berita</th><th scope="col">Kategori</th><th scope="col" className="num">Kunjungan</th></tr></thead>
            <tbody>
              {a.top.map((t) => (
                <tr key={t.id}>
                  <td><Link href={`/berita/${t.slug}`}>{t.title || "Berita tanpa judul"}</Link></td>
                  <td>{t.categoryName ?? "Tanpa kategori"}</td>
                  <td className="num">{nf.format(t.views)} <span className="num-unit">kunjungan</span></td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="two-col">
            <section aria-labelledby="sumber-h">
              <h2 className="sec" id="sumber-h">Dari mana pembaca datang</h2>
              <HBars rows={sourceRows} total={a.total} />
              <p className="hint">Sumber dibaca dari halaman sebelumnya yang dibuka pembaca. Banyak aplikasi pesan tidak mengirimkannya, sehingga masuk ke &ldquo;Langsung atau tidak diketahui&rdquo;.</p>
            </section>
            <section aria-labelledby="kategori-h">
              <h2 className="sec" id="kategori-h">Menurut kategori</h2>
              <HBars rows={a.categories.map((c) => ({ label: c.name, views: c.views }))} total={a.total} />
            </section>
          </div>
        </>
      )}
    </>
  );
}
