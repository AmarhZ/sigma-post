import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SitePage } from "@/components/SitePage";
import { Empty, Pager, PopularList, Row } from "@/components/Cards";
import { byTag, countByTag, popular, publishDue, tagBySlug } from "@/lib/queries";

export const dynamic = "force-dynamic";
const PER = 8;

export async function generateMetadata({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ halaman?: string }> }): Promise<Metadata> {
  const slug = (await params).slug;
  const t = await tagBySlug(slug);
  if (!t) return { title: "Topik tidak ditemukan" };
  const page = Math.max(1, Number.parseInt((await searchParams).halaman ?? "1", 10) || 1);
  return {
    title: `Topik: ${t.name}`,
    description: `Kumpulan berita Sigma Post tentang ${t.name}.`,
    alternates: { canonical: page > 1 ? `/topik/${t.slug}?halaman=${page}` : `/topik/${t.slug}` },
  };
}

export default async function Topik({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ halaman?: string }> }) {
  const { slug } = await params;
  const page = Math.max(1, Number.parseInt((await searchParams).halaman ?? "1", 10) || 1);
  const tag = await tagBySlug(slug);
  if (!tag) notFound();
  await publishDue();
  const total = await countByTag(slug);
  // Topik yang belum punya berita terbit tidak ditampilkan, supaya tag dari draf tidak bocor ke publik.
  if (total === 0) notFound();
  const [rows, pop] = await Promise.all([byTag(slug, PER, (page - 1) * PER), popular(5)]);
  const pages = Math.max(1, Math.ceil(total / PER));
  return (
    <SitePage>
      <div className="wrap">
        <header style={{ margin: "32px 0 8px", borderTop: "3px solid var(--ink)", paddingTop: 12 }}>
          <p className="kicker">Topik</p>
          <h1 style={{ fontSize: 40 }}>{tag.name}</h1>
          <p className="meta" style={{ marginTop: 6 }}>{total} berita terbit</p>
        </header>
        <div className="cols" style={{ marginTop: 24 }}>
          <div>
            {rows.length ? (
              <div className="list">{rows.map((c) => <Row key={c.id} c={c} />)}</div>
            ) : (
              <Empty title="Halaman ini kosong"><p>Tidak ada berita di halaman ini.</p></Empty>
            )}
            <Pager page={page} pages={pages} hrefFor={(p) => `/topik/${slug}?halaman=${p}`} />
          </div>
          <aside className="side" aria-label="Terpopuler"><PopularList items={pop} /></aside>
        </div>
      </div>
    </SitePage>
  );
}
