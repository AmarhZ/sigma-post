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
import { SITE, SITE_NAME, absolute, jsonLd } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const row = await articleBySlug((await params).slug);
  if (!row) return { title: "Berita tidak ditemukan" };
  const a = row.a;
  const description = a.metaDescription || a.summary;
  return {
    title: a.title,
    description,
    alternates: { canonical: `/berita/${a.slug}` },
    openGraph: {
      title: a.title,
      description,
      type: "article",
      url: `/berita/${a.slug}`,
      publishedTime: a.publishedAt?.toISOString(),
      modifiedTime: a.updatedAt.toISOString(),
      section: row.categoryName ?? undefined,
      authors: row.authorName ? [row.authorName] : undefined,
      images: a.imageUrl ? [{ url: absolute(a.imageUrl), width: a.imageWidth || undefined, height: a.imageHeight || undefined, alt: a.imageAlt }] : undefined,
    },
    twitter: { card: a.imageUrl ? "summary_large_image" : "summary", title: a.title, description },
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

  const structured = {
    "@context": "https://schema.org",
    "@type": a.kind === "opini" ? "OpinionNewsArticle" : "NewsArticle",
    headline: a.title.slice(0, 110),
    description: a.metaDescription || a.summary,
    inLanguage: "id",
    mainEntityOfPage: url,
    datePublished: a.publishedAt?.toISOString(),
    dateModified: a.updatedAt.toISOString(),
    articleSection: row.categoryName ?? undefined,
    image: a.imageUrl ? [absolute(a.imageUrl)] : undefined,
    author: row.authorName ? [{ "@type": "Person", name: row.authorName }] : [{ "@type": "Organization", name: SITE_NAME }],
    publisher: { "@type": "Organization", name: SITE_NAME, url: SITE },
  };

  return (
    <SitePage current={row.categorySlug ?? undefined}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structured) }} />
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
              <img
                src={a.imageUrl}
                srcSet={a.imageThumbUrl ? `${a.imageThumbUrl} 640w, ${a.imageUrl} 1600w` : undefined}
                sizes="(min-width: 1000px) 960px, 100vw"
                alt={a.imageAlt}
                width={a.imageWidth || 1280}
                height={a.imageHeight || 720}
                fetchPriority="high"
              />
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
