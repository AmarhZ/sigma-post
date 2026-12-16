import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { can, roleLabel } from "@/lib/permissions";
import { formatDateTime } from "@/lib/format";
import { MIN_QUERY, snippetParts } from "@/lib/admin-search";
import { searchArticles, searchReports, searchUsers } from "@/lib/admin-search-store";
import { kindLabel } from "@/lib/reports";

export const metadata: Metadata = { title: "Cari di ruang redaksi" };
export const dynamic = "force-dynamic";

const LABEL: Record<string, string> = { terbit: "Terbit", review: "Review", terjadwal: "Terjadwal", draf: "Draf" };
const REPORT_LABEL: Record<string, string> = { baru: "Baru", selesai: "Ditindaklanjuti", ditolak: "Ditolak" };

function Snippet({ raw }: { raw: string }) {
  return (
    <>
      {snippetParts(raw).map((p, i) => (p.hit ? <mark key={i}>{p.text}</mark> : <span key={i}>{p.text}</span>))}
    </>
  );
}

export default async function CariAdmin({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const user = await requireUser();
  const q = ((await searchParams).q ?? "").trim().slice(0, 100);
  const ready = q.length >= MIN_QUERY || /^#?\d+$/.test(q);
  const [arts, reps, usr] = ready
    ? await Promise.all([
        searchArticles(q),
        can(user.role, "reports") ? searchReports(q) : Promise.resolve([]),
        can(user.role, "users") ? searchUsers(q) : Promise.resolve([]),
      ])
    : [[], [], []];

  return (
    <>
      <h1>Cari di ruang redaksi</h1>
      <form action="/admin/cari" role="search" className="admin-search-page">
        <label htmlFor="cari-admin" className="sr-only">Kata kunci</label>
        <input id="cari-admin" name="q" type="search" defaultValue={q} placeholder="Judul, isi, penulis, topik, atau nomor berita" maxLength={100} />
        <button className="btn" type="submit">Cari</button>
      </form>
      <p className="hint">Mencari di semua berita, termasuk draf. Awalan kata cukup. Ketik #12 untuk membuka berita nomor 12.</p>

      {!q ? null : !ready ? (
        <p className="hint" role="status">Ketik minimal {MIN_QUERY} karakter.</p>
      ) : (
        <>
          <h2 className="sec">Berita ({arts.length}{arts.length === 40 ? "+" : ""})</h2>
          {arts.length === 0 ? (
            <p className="hint" role="status">Tidak ada berita yang cocok dengan &ldquo;{q}&rdquo;.</p>
          ) : (
            <ul className="found">
              {arts.map((r) => (
                <li key={r.id}>
                  <Link className="title" href={`/admin/berita/${r.id}`}>{r.title || "Tanpa judul"}</Link>
                  <span className={`status ${r.status}`}>{LABEL[r.status] ?? r.status}</span>
                  <p className="found-snip"><Snippet raw={r.snippet ?? ""} /></p>
                  <p className="meta">#{r.id} | {r.categoryName ?? "Tanpa kategori"} | {r.authorName ?? "Penulis dihapus"} | diubah {formatDateTime(r.updatedAt)}</p>
                </li>
              ))}
            </ul>
          )}
          {arts.length === 40 && <p className="hint">Hanya 40 teratas yang ditampilkan. Tambahkan kata kunci untuk mempersempit.</p>}

          {can(user.role, "reports") && reps.length > 0 && (
            <>
              <h2 className="sec">Laporan pembaca ({reps.length})</h2>
              <ul className="found">
                {reps.map((r) => (
                  <li key={r.id}>
                    <Link className="title" href={`/admin/laporan?status=${r.status}`}>{r.message.slice(0, 120)}{r.message.length > 120 ? "..." : ""}</Link>
                    <span className="meta"> {REPORT_LABEL[r.status] ?? r.status}</span>
                    <p className="meta">Berita: <Link href={`/admin/berita/${r.articleId}`}>{r.title || "Tanpa judul"}</Link> | {formatDateTime(r.createdAt)}</p>
                  </li>
                ))}
              </ul>
            </>
          )}

          {can(user.role, "users") && usr.length > 0 && (
            <>
              <h2 className="sec">Pengguna ({usr.length})</h2>
              <ul className="found">
                {usr.map((u) => (
                  <li key={u.id}>
                    <Link className="title" href="/admin/pengguna">{u.name}</Link>
                    <p className="meta">{u.email} | {roleLabel(u.role)}{u.active ? "" : " | nonaktif"}</p>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </>
  );
}
