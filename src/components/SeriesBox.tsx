import Link from "next/link";
import { neighbours } from "@/lib/series";

type Item = { id: number; slug: string; title: string };

/** Kotak di bawah berita yang menjadi bagian liputan khusus: posisi, serta tautan ke bagian sebelum dan sesudahnya. */
export function SeriesBox({ series, items, currentId }: { series: { slug: string; title: string }; items: Item[]; currentId: number }) {
  const n = neighbours(items, currentId);
  if (!n) return null;
  return (
    <aside className="series-box" aria-labelledby="seri-h">
      <p className="kicker">Liputan khusus</p>
      <h2 id="seri-h"><Link href={`/liputan/${series.slug}`}>{series.title}</Link></h2>
      <p className="meta series-pos">Bagian {n.index} dari {n.total} berita</p>
      <div className="series-nav">
        {n.prev ? <Link href={`/berita/${n.prev.slug}`} rel="prev">Sebelumnya: {n.prev.title}</Link> : <span />}
        {n.next ? <Link href={`/berita/${n.next.slug}`} rel="next">Berikutnya: {n.next.title}</Link> : <span />}
      </div>
      <p style={{ margin: "8px 0 0" }}><Link href={`/liputan/${series.slug}`}>Lihat semua bagian</Link></p>
    </aside>
  );
}
