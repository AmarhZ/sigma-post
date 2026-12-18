import Link from "next/link";
import { categoriesList } from "@/lib/queries";

export async function SiteFooter() {
  const cats = await categoriesList();
  return (
    <footer className="footer">
      <div className="wrap">
        <div>
          <h2>Sigma Post</h2>
          <p>Situs berita dengan tampilan terang dan ruang redaksi untuk menulis, menyunting, dan menjadwalkan berita.</p>
        </div>
        <div>
          <h2>Kategori</h2>
          <ul>
            {cats.map((c) => (
              <li key={c.id}><Link href={`/kategori/${c.slug}`}>{c.name}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <h2>Redaksi</h2>
          <ul>
            <li><Link href="/terkini">Berita terkini</Link></li>
            <li><Link href="/liputan">Liputan khusus</Link></li>
            <li><Link href="/cari">Pencarian</Link></li>
            <li><Link href="/koreksi">Koreksi</Link></li>
            <li><Link href="/admin">Masuk ruang redaksi</Link></li>
          </ul>
        </div>
        <p className="legal" style={{ gridColumn: "1 / -1" }}>© {new Date().getFullYear()} Sigma Post. Logo bersifat sementara.</p>
      </div>
    </footer>
  );
}
