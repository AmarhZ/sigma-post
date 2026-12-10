import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { adminList, statusCounts } from "@/lib/admin-data";
import { can } from "@/lib/permissions";
import { flash } from "@/lib/messages";
import { formatDateTime } from "@/lib/format";
import { Flash } from "@/components/Flash";
import { createArticle } from "../actions";

export const metadata: Metadata = { title: "Berita" };

const TABS = [
  { id: "", label: "Semua" },
  { id: "terbit", label: "Terbit" },
  { id: "review", label: "Review" },
  { id: "terjadwal", label: "Terjadwal" },
  { id: "draf", label: "Draf" },
];
const LABEL: Record<string, string> = { terbit: "Terbit", review: "Review", terjadwal: "Terjadwal", draf: "Draf" };

export default async function Dasbor({ searchParams }: { searchParams: Promise<{ status?: string; ok?: string; err?: string; akses?: string }> }) {
  const sp = await searchParams;
  const user = await requireUser();
  const status = TABS.some((t) => t.id === sp.status) ? (sp.status ?? "") : "";
  const [rows, counts] = await Promise.all([adminList(status || undefined), statusCounts()]);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 16, flexWrap: "wrap", alignItems: "start" }}>
        <div>
          <h1>Berita</h1>
          <p className="lede">{total} berita di basis data. Mulai dari yang menunggu review.</p>
        </div>
        {can(user.role, "write") && (
          <form action={createArticle}><button className="btn" type="submit">Tulis berita baru</button></form>
        )}
      </div>
      <Flash f={flash(sp)} />
      <div className="summary-row">
        {TABS.slice(1).map((t) => (
          <Link key={t.id} href={`/admin?status=${t.id}`}>
            <b>{counts[t.id] ?? 0}</b>
            <span>{t.label}</span>
          </Link>
        ))}
      </div>
      <nav className="tabs" aria-label="Filter status">
        {TABS.map((t) => (
          <Link key={t.id} href={t.id ? `/admin?status=${t.id}` : "/admin"} aria-current={status === t.id ? "page" : undefined}>{t.label}</Link>
        ))}
      </nav>
      {rows.length === 0 ? (
        <div className="state" role="status">
          <h2>{status ? `Tidak ada berita berstatus ${LABEL[status]}` : "Belum ada berita"}</h2>
          <p>{can(user.role, "write") ? "Pilih Tulis berita baru untuk membuat draf pertama." : "Peran Anda tidak bisa membuat berita. Minta Redaktur mengubah peran Anda."}</p>
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <caption className="sr-only">Daftar berita, terbaru diubah di atas</caption>
            <thead>
              <tr><th scope="col">Judul</th><th scope="col">Status</th><th scope="col">Kategori</th><th scope="col">Penulis</th><th scope="col">Diubah</th></tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td><Link className="title" href={`/admin/berita/${r.id}`}>{r.title || "Tanpa judul"}</Link></td>
                  <td>
                    <span className={`status ${r.status}`}>{LABEL[r.status] ?? r.status}</span>
                    {r.status === "terjadwal" && <div className="meta">{formatDateTime(r.scheduledAt)}</div>}
                  </td>
                  <td>{r.categoryName ?? <span className="meta">Belum dipilih</span>}</td>
                  <td>{r.authorName ?? ""}</td>
                  <td>{formatDateTime(r.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
