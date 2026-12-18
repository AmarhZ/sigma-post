import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SitePage } from "@/components/SitePage";
import { ArticleView } from "@/components/ArticleView";
import { ViewPing } from "@/components/ViewPing";
import { ReportForm } from "@/components/ReportForm";
import { Card, PopularList, SectionHead } from "@/components/Cards";
import { articleBySlug, popular, publishDue, related } from "@/lib/queries";
import { tagsOfArticle } from "@/lib/tag-store";
import { seriesContext } from "@/lib/series-store";
import { SeriesBox } from "@/components/SeriesBox";
import { SITE, SITE_NAME, absolute, jsonLd } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const row = await articleBySlug((await params).slug);
  if (!row) return { title: "Berita tidak ditemukan" };
  const a = row.a;
  const description = a.metaDescription || a.summary;
  // Tanpa foto utama, berbagi memakai kartu judul buatan /og/[slug].
  const share = a.imageUrl
    ? [{ url: absolute(a.imageUrl), width: a.imageWidth || undefined, height: a.imageHeight || undefined, alt: a.imageAlt }]
    : [{ url: absolute(`/og/${a.slug}`), width: 1200, height: 630, alt: a.title }];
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
      images: share,
    },
    twitter: { card: "summary_large_image", title: a.title, description, images: share.map((i) => i.url) },
  };
}

export default async function Berita({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await publishDue();
  const row = await articleBySlug(slug);
  if (!row) notFound();
  const { a } = row;
  const [more, pop, topics, seri] = await Promise.all([related(row.categorySlug, a.id, 3), popular(5), tagsOfArticle(a.id), seriesContext(a.seriesId)]);
  const url = `${SITE}/berita/${a.slug}`;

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
    keywords: topics.length ? topics.map((t) => t.name).join(", ") : undefined,
    image: [absolute(a.imageUrl || `/og/${a.slug}`)],
    author: row.authorName ? [{ "@type": "Person", name: row.authorName, url: a.authorId ? `${SITE}/penulis/${a.authorId}` : undefined }] : [{ "@type": "Organization", name: SITE_NAME }],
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
        <ArticleView row={row} topics={topics} />
        {seri && <SeriesBox series={seri.series} items={seri.items} currentId={a.id} />}
        <ReportForm articleId={a.id} />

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
