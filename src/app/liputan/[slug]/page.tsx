import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SitePage } from "@/components/SitePage";
import { publishDue } from "@/lib/queries";
import { seriesArticles, seriesBySlug } from "@/lib/series-store";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const s = await seriesBySlug((await params).slug);
  if (!s) return { title: "Liputan tidak ditemukan" };
  return {
    title: `Liputan khusus: ${s.title}`,
    description: s.description || `Kumpulan berita Sigma Post: ${s.title}.`,
    alternates: { canonical: `/liputan/${s.slug}` },
  };
}

export default async function LiputanKhusus({ params }: { params: Promise<{ slug: string }> }) {
  const s = await seriesBySlug((await params).slug);
  if (!s) notFound();
  await publishDue();
  const items = await seriesArticles(s.id);
  // Liputan yang belum punya berita terbit tidak ditampilkan, supaya judul dari draf tidak bocor ke publik.
  if (items.length === 0) notFound();
  return (
    <SitePage>
      <div className="wrap">
        <nav className="crumbs" aria-label="Jejak halaman">
          <ol>
            <li><Link href="/">Beranda</Link></li>
            <li><Link href="/liputan">Liputan khusus</Link></li>
          </ol>
        </nav>
        <header style={{ margin: "16px 0 8px", borderTop: "3px solid var(--ink)", paddingTop: 12, maxWidth: 760 }}>
          <p className="kicker">Liputan khusus</p>
          <h1 style={{ fontSize: 40 }}>{s.title}</h1>
          {s.description && <p style={{ marginTop: 8, fontSize: 18 }}>{s.description}</p>}
          <p className="meta" style={{ marginTop: 6 }}>{items.length} berita, dari yang paling awal</p>
        </header>
        <ol className="series-list" style={{ marginTop: 24, maxWidth: 760 }}>
          {items.map((a) => (
            <li key={a.id}>
              <h2><Link href={`/berita/${a.slug}`}>{a.title}</Link></h2>
              {a.summary && <p>{a.summary}</p>}
              <p className="meta">{formatDate(a.publishedAt)}</p>
            </li>
          ))}
        </ol>
      </div>
    </SitePage>
  );
}
