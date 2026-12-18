import type { Metadata } from "next";
import { requirePermission } from "@/lib/auth";
import { backupCounts } from "@/lib/backup-store";

export const metadata: Metadata = { title: "Cadangan dan ekspor" };
export const dynamic = "force-dynamic";

export default async function Cadangan() {
  await requirePermission("backup");
  const n = await backupCounts();
  return (
    <>
      <h1>Cadangan dan ekspor</h1>
      <p className="lede">
        Salinan isi situs yang bisa Anda simpan sendiri: {n.articles} berita ({n.published} terbit). Hanya Redaktur yang bisa mengunduh, dan setiap unduhan tercatat di log audit.
      </p>

      <h2>Cadangan lengkap (JSON)</h2>
      <p>Semua berita beserta kategori, topik, liputan khusus, pengaturan beranda, catatan editor, dan daftar pengguna.</p>
      <div className="report-actions">
        <a className="btn" href="/api/admin/cadangan" download>Unduh cadangan</a>
        <a className="btn secondary" href="/api/admin/cadangan?revisi=1" download>Unduh dengan riwayat revisi ({n.revisions})</a>
      </div>
      <ul className="hint" style={{ marginTop: 12 }}>
        <li>Tidak termasuk: kata sandi, kunci dan kode pemulihan verifikasi dua langkah, laporan pembaca (memuat email pelapor), log audit, dan hitungan kunjungan.</li>
        <li>Foto tidak ikut. Cadangan hanya menyimpan alamat foto; berkas fotonya tetap di Vercel Blob.</li>
        <li>Alat pemulihan otomatis belum ada. Berkas ini untuk disimpan dan dibaca ulang, atau diimpor manual bila diperlukan.</li>
      </ul>

      <h2>Daftar berita (CSV)</h2>
      <p>Satu baris per berita: judul, status, kategori, penulis, tanggal, dan jumlah tayang. Bisa dibuka di Excel atau Google Sheets.</p>
      <div className="report-actions">
        <a className="btn secondary" href="/api/admin/cadangan?format=csv" download>Unduh daftar berita</a>
      </div>
      <p className="hint" style={{ marginTop: 12 }}>
        Simpan berkas cadangan di tempat yang aman. Isinya seluruh tulisan, termasuk draf yang belum terbit, dan email pengguna.
      </p>
    </>
  );
}
