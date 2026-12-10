import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SitePage } from "@/components/SitePage";
import { ArticleTools } from "@/components/ArticleTools";
import { ViewPing } from "@/components/ViewPing";
import { Card, PopularList, SectionHead } from "@/components/Cards";
import { articleBySlug, popular, publishDue, related } from "@/lib/queries";
import { parseBody } from "@/lib/content";
import { formatDateTime, readMinutes } from "@/lib/format";

export const dynamic = "force-dynamic";
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const row = await articleBySlug((await params).slug);
  if (!row) return { title: "Berita tidak ditemukan" };
  const a = row.a;
  const description = a.metaDescription || a.summary;
  return {
    title: a.title,
    description,
    openGraph: { title: a.title, description, type: "article", images: a.imageUrl ? [a.imageUrl] : undefined },
  };
}

export default async function Berita({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await publishDue();
  const row = await articleBySlug(slug);
  if (!row) notFound();
  const { a } = row;
  const [more, pop] = await Promise.all([related(row.categorySlug, a.id, 3), popular(5)]);
  const blocks = parseBody(a.body);
  const url = `${SITE}/berita/${a.slug}`;
  const updated = a.updatedAt.getTime() - (a.publishedAt?.getTime() ?? 0) > 3600_000;

  return (
    <SitePage current={row.categorySlug ?? undefined}>
      <ViewPing id={a.id} />
      <div className="wrap">
        <nav className="crumbs" aria-label="Jejak halaman">
          <ol>
            <li><Link href="/">Beranda</Link></li>
            {row.categorySlug && <li><Link href={`/kategori/${row.categorySlug}`}>{row.categoryName}</Link></li>}
          </ol>
        </nav>
        <article>
          <header className="article-head">
            <span className="kicker">{a.kind === "opini" ? "Opini" : "Berita"}</span>
            <h1>{a.title}</h1>
            {a.summary && <p className="standfirst">{a.summary}</p>}
            <div className="byline">
              {row.authorName && <span>Oleh {row.authorName}</span>}
              <span>Terbit {formatDateTime(a.publishedAt)}</span>
              {updated && <span>Diperbarui {formatDateTime(a.updatedAt)}</span>}
              <span>{readMinutes(a.body)} menit baca</span>
            </div>
            <ArticleTools url={url} title={a.title} />
          </header>

          {a.imageUrl && (
            <figure className="figure">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={a.imageUrl} alt={a.imageAlt} width={1280} height={720} fetchPriority="high" />
              {(a.imageCaption || a.imageCredit) && (
                <figcaption>
                  {a.imageCaption}
                  {a.imageCaption && a.imageCredit ? " " : ""}
                  {a.imageCredit && <span>Foto: {a.imageCredit}</span>}
                </figcaption>
              )}
            </figure>
          )}

          <div className="prose" id="isi-artikel">
            {blocks.map((b, i) =>
              b.type === "h2" ? <h2 key={i}>{b.text}</h2>
              : b.type === "quote" ? <blockquote key={i}>{b.text}</blockquote>
              : b.type === "list" ? <ul key={i}>{b.items.map((it, j) => <li key={j}>{it}</li>)}</ul>
              : <p key={i}>{b.text}</p>,
            )}
          </div>

          {a.correctionNote && (
            <aside className="correction" aria-label="Catatan koreksi">
              <strong>Catatan koreksi</strong>
              {a.correctionNote}
            </aside>
          )}
        </article>

        <div className="aside-block cols">
          <section aria-labelledby="rel-h">
            <SectionHead id="rel-h" title="Baca juga" />
            {more.length ? (
              <div className="grid-3">{more.map((c) => <Card key={c.id} c={c} />)}</div>
            ) : (
              <p className="meta">Belum ada berita lain di kategori ini.</p>
            )}
          </section>
          <aside className="side" aria-label="Terpopuler"><PopularList items={pop} /></aside>
        </div>
      </div>
    </SitePage>
  );
}
