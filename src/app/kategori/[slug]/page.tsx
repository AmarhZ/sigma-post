import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SitePage } from "@/components/SitePage";
import { Empty, Pager, PopularList, Row } from "@/components/Cards";
import { byCategory, categoryBySlug, countByCategory, popular, publishDue } from "@/lib/queries";

export const dynamic = "force-dynamic";
const PER = 8;

export async function generateMetadata({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ halaman?: string }> }): Promise<Metadata> {
  const c = await categoryBySlug((await params).slug);
  const page = Math.max(1, Number.parseInt((await searchParams).halaman ?? "1", 10) || 1);
  return c ? { title: c.name, alternates: { canonical: page > 1 ? `/kategori/${c.slug}?halaman=${page}` : `/kategori/${c.slug}` } } : { title: "Kategori tidak ditemukan" };
}

export default async function Kategori({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ halaman?: string }>;
}) {
  const { slug } = await params;
  const page = Math.max(1, Number.parseInt((await searchParams).halaman ?? "1", 10) || 1);
  const cat = await categoryBySlug(slug);
  if (!cat) notFound();
  await publishDue();
  const [rows, total, pop] = await Promise.all([
    byCategory(slug, PER, (page - 1) * PER),
    countByCategory(slug),
    popular(5),
  ]);
  const pages = Math.max(1, Math.ceil(total / PER));
  return (
    <SitePage current={slug}>
      <div className="wrap">
        <header style={{ margin: "32px 0 8px", borderTop: "3px solid var(--ink)", paddingTop: 12 }}>
          <h1 style={{ fontSize: 40 }}>{cat.name}</h1>
          <p className="meta" style={{ marginTop: 6 }}>{total} berita terbit</p>
        </header>
        <div className="cols" style={{ marginTop: 24 }}>
          <div>
            {rows.length ? (
              <div className="list">{rows.map((c) => <Row key={c.id} c={c} />)}</div>
            ) : (
              <Empty title={`Belum ada berita ${cat.name}`}>
                <p>Berita di kategori ini akan tampil setelah redaksi menerbitkannya.</p>
              </Empty>
            )}
            <Pager page={page} pages={pages} hrefFor={(p) => `/kategori/${slug}?halaman=${p}`} />
          </div>
          <aside className="side" aria-label="Terpopuler"><PopularList items={pop} /></aside>
        </div>
      </div>
    </SitePage>
  );
}
