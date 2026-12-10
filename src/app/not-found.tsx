import Link from "next/link";

export default function NotFound() {
  return (
    <main id="isi" className="wrap" style={{ padding: "48px var(--gutter)" }}>
      <div className="state">
        <h1 style={{ fontSize: 24 }}>Halaman tidak ditemukan</h1>
        <p>Alamat ini tidak ada, atau beritanya belum terbit.</p>
        <Link className="btn" href="/">Kembali ke beranda</Link>
      </div>
    </main>
  );
}
