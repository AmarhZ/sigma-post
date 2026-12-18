import type { Metadata } from "next";
import Link from "next/link";
import { and, desc, eq, sql } from "drizzle-orm";
import { requirePermission } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { auditLog } from "@/lib/schema";
import { AUDIT_CATEGORIES } from "@/lib/audit";
import { formatDateTime } from "@/lib/format";
import { Pager } from "@/components/Cards";

export const metadata: Metadata = { title: "Log audit" };
export const dynamic = "force-dynamic";
const PER = 30;

const AKSI: Record<string, string> = {
  masuk: "Masuk",
  "masuk-kode-pemulihan": "Masuk dengan kode pemulihan",
  keluar: "Keluar",
  "kata-sandi-diganti": "Mengganti kata sandi",
  "keluar-dari-perangkat-lain": "Mengeluarkan perangkat lain",
  "dua-langkah-aktif": "Mengaktifkan verifikasi dua langkah",
  "dua-langkah-mati": "Mematikan verifikasi dua langkah",
  "kode-pemulihan-baru": "Membuat kode pemulihan baru",
  "dua-langkah-diatur-ulang": "Mengatur ulang dua langkah pengguna",
  dibuat: "Membuat",
  diubah: "Mengubah",
  "diajukan-review": "Mengajukan review",
  terbit: "Menerbitkan",
  "terbit-terjadwal": "Terbit otomatis sesuai jadwal",
  dijadwalkan: "Menjadwalkan",
  "jadwal-dibatalkan": "Membatalkan jadwal",
  "dikembalikan-ke-draf": "Mengembalikan ke draf",
  "revisi-dipulihkan": "Memulihkan revisi",
  "diambil-alih": "Mengambil alih berita",
  koreksi: "Menambah atau mengubah catatan koreksi",
  dihapus: "Menghapus berita",
  "cadangan-diunduh": "Mengunduh cadangan atau ekspor data",
  "liputan-dibuat": "Membuat liputan khusus",
  "liputan-diubah": "Mengubah liputan khusus",
  "liputan-dihapus": "Menghapus liputan khusus",
  "laporan-selesai": "Menandai laporan pembaca sudah ditindaklanjuti",
  "laporan-ditolak": "Menolak laporan pembaca",
  "galat-selesai": "Menandai galat sudah ditangani",
  "galat-dibersihkan": "Membersihkan galat yang sudah selesai",
};

export default async function Audit({ searchParams }: { searchParams: Promise<{ jenis?: string; halaman?: string }> }) {
  await requirePermission("audit");
  const sp = await searchParams;
  const jenis = AUDIT_CATEGORIES.find((c) => c.id === sp.jenis)?.id;
  const page = Math.max(1, Number.parseInt(sp.halaman ?? "1", 10) || 1);
  const db = await getDb();
  const where = jenis ? eq(auditLog.category, jenis) : undefined;
  const [rows, [{ n }]] = await Promise.all([
    db.select().from(auditLog).where(where).orderBy(desc(auditLog.createdAt), desc(auditLog.id)).limit(PER).offset((page - 1) * PER),
    db.select({ n: sql<number>`count(*)::int` }).from(auditLog).where(and(where)),
  ]);
  const pages = Math.max(1, Math.ceil(n / PER));
  const href = (j: string | undefined, p = 1) => `/admin/audit?${new URLSearchParams({ ...(j ? { jenis: j } : {}), ...(p > 1 ? { halaman: String(p) } : {}) }).toString()}`;

  return (
    <>
      <h1>Log audit</h1>
      <p className="lede">Catatan siapa melakukan apa di ruang redaksi, dari yang terbaru. Hanya Redaktur yang bisa melihatnya, dan catatan tidak bisa diubah dari sini. Isi berita dan kata sandi tidak pernah dicatat.</p>
      <nav className="audit-filter" aria-label="Saring log">
        <Link href={href(undefined)} aria-current={!jenis ? "true" : undefined}>Semua</Link>
        {AUDIT_CATEGORIES.map((c) => (
          <Link key={c.id} href={href(c.id)} aria-current={jenis === c.id ? "true" : undefined}>{c.label}</Link>
        ))}
      </nav>
      {rows.length === 0 ? (
        <p className="hint">Belum ada catatan{jenis ? " untuk jenis ini" : ""}.</p>
      ) : (
        <table className="audit-table">
          <thead><tr><th scope="col">Waktu</th><th scope="col">Siapa</th><th scope="col">Kegiatan</th><th scope="col">Rincian</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td>{formatDateTime(r.createdAt)}</td>
                <td>{r.userName}</td>
                <td>{AKSI[r.action] ?? r.action}</td>
                <td>
                  {r.targetType === "artikel" && r.targetId && r.action !== "dihapus" ? (
                    <Link href={`/admin/berita/${r.targetId}`}>{r.detail || "Berita tanpa judul"}</Link>
                  ) : (
                    r.detail
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <Pager page={page} pages={pages} hrefFor={(p) => href(jenis, p)} />
    </>
  );
}
