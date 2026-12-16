import type { Metadata } from "next";
import Link from "next/link";
import { requirePermission } from "@/lib/auth";
import { counts, listReports } from "@/lib/report-store";
import { STATUSES, kindLabel, type Status } from "@/lib/reports";
import { formatDateTime } from "@/lib/format";
import { flash } from "@/lib/messages";
import { Flash } from "@/components/Flash";
import { Pager } from "@/components/Cards";
import { setReportStatus } from "./actions";

export const metadata: Metadata = { title: "Laporan pembaca" };
export const dynamic = "force-dynamic";
const PER = 20;

type SP = { status?: string; halaman?: string; ok?: string; err?: string };

export default async function Laporan({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePermission("reports");
  const sp = await searchParams;
  const status: Status = STATUSES.find((s) => s.id === sp.status)?.id ?? "baru";
  const page = Math.max(1, Number.parseInt(sp.halaman ?? "1", 10) || 1);
  const [{ rows, total }, tally] = await Promise.all([listReports(status, PER, (page - 1) * PER), counts()]);
  const pages = Math.max(1, Math.ceil(total / PER));
  const href = (s: Status, p = 1) => `/admin/laporan?${new URLSearchParams({ status: s, ...(p > 1 ? { halaman: String(p) } : {}) }).toString()}`;

  return (
    <>
      <h1>Laporan pembaca</h1>
      <p className="lede">
        Kesalahan yang dilaporkan pembaca dari halaman berita. Periksa dulu kebenarannya. Bila benar, ubah beritanya dan isi Catatan koreksi di editor, lalu tandai sudah ditindaklanjuti. Laporan yang sudah ditangani dihapus otomatis setelah 6 bulan, termasuk email pelapor.
      </p>
      <Flash f={flash(sp)} />
      <nav className="audit-filter" aria-label="Saring laporan">
        {STATUSES.map((s) => (
          <Link key={s.id} href={href(s.id)} aria-current={s.id === status ? "true" : undefined}>
            {s.label} ({tally[s.id]})
          </Link>
        ))}
      </nav>

      {rows.length === 0 ? (
        <p className="hint">{status === "baru" ? "Tidak ada laporan baru." : "Belum ada laporan dengan status ini."}</p>
      ) : (
        <ul className="reports">
          {rows.map((r) => (
            <li key={r.id}>
              <div className="report-head">
                <strong>{kindLabel(r.kind)}</strong>
                <span className="meta">{formatDateTime(r.createdAt)}</span>
              </div>
              <p className="report-msg">{r.message}</p>
              <p className="meta">
                Berita: <Link href={`/berita/${r.slug}`}>{r.title || "Berita tanpa judul"}</Link>
                {" | "}
                {r.contact ? <>Pelapor: <a href={`mailto:${r.contact}`}>{r.contact}</a></> : "Pelapor tidak meninggalkan email"}
              </p>
              {r.status === "baru" ? (
                <div className="report-actions">
                  <Link className="btn secondary small" href={`/admin/berita/${r.articleId}`}>Buka di editor</Link>
                  <form action={setReportStatus}>
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="to" value="selesai" />
                    <button className="btn small" type="submit">Sudah ditindaklanjuti</button>
                  </form>
                  <form action={setReportStatus}>
                    <input type="hidden" name="id" value={r.id} />
                    <input type="hidden" name="to" value="ditolak" />
                    <button className="btn secondary small" type="submit">Tolak</button>
                  </form>
                </div>
              ) : (
                <p className="meta">{r.status === "selesai" ? "Ditindaklanjuti" : "Ditolak"} oleh {r.handledByName ?? "pengguna yang sudah dihapus"}, {formatDateTime(r.handledAt)}</p>
              )}
            </li>
          ))}
        </ul>
      )}
      <Pager page={page} pages={pages} hrefFor={(p) => href(status, p)} />
    </>
  );
}
