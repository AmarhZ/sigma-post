import Link from "next/link";
import { ArticleTools } from "@/components/ArticleTools";
import { parseBody, type Block } from "@/lib/content";
import { parseInline } from "@/lib/inline";
import { formatDate, formatDateTime, readMinutes } from "@/lib/format";
import { SITE } from "@/lib/site";
import type { articles } from "@/lib/schema";

/** Teks dengan tanda **tebal**, *miring*, dan [tautan](alamat) menjadi elemen React, tanpa HTML mentah. */
export function InlineText({ text }: { text: string }) {
  return (
    <>
      {parseInline(text).map((p, i) =>
        p.type === "strong" ? <strong key={i}>{p.text}</strong>
        : p.type === "em" ? <em key={i}>{p.text}</em>
        : p.type === "link" ? (
          <a key={i} href={p.href} {...(p.href.startsWith("/") ? {} : { rel: "noopener noreferrer" })}>{p.text}</a>
        )
        : <span key={i}>{p.text}</span>,
      )}
    </>
  );
}

export type ArticleRow = {
  a: typeof articles.$inferSelect;
  categorySlug: string | null;
  categoryName: string | null;
  authorName: string | null;
};

function BodyFigure({ b }: { b: Extract<Block, { type: "img" }> }) {
  const { image } = b;
  return (
    <figure className="body-fig">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={image.src}
        srcSet={image.thumb && image.thumbWidth && image.width ? `${image.thumb} ${image.thumbWidth}w, ${image.src} ${image.width}w` : undefined}
        sizes="(min-width: 760px) 680px, 100vw"
        alt={b.alt}
        width={image.width ?? undefined}
        height={image.height ?? undefined}
        loading="lazy"
        decoding="async"
      />
      {b.caption && <figcaption>{b.caption}</figcaption>}
    </figure>
  );
}

/** Tampilan berita persis seperti yang dilihat pembaca. Dipakai halaman berita dan pratinjau editor. */
export function ArticleView({ row, preview = false, topics = [] }: { row: ArticleRow; preview?: boolean; topics?: { slug: string; name: string }[] }) {
  const { a } = row;
  const blocks = parseBody(a.body);
  const updated = !!a.publishedAt && a.updatedAt.getTime() - a.publishedAt.getTime() > 3600_000;
  return (
    <article>
      <header className="article-head">
        <span className="kicker">{a.kind === "opini" ? "Opini" : "Berita"}</span>
        <h1>{a.title || "Berita tanpa judul"}</h1>
        {a.summary && <p className="standfirst">{a.summary}</p>}
        <div className="byline">
          {row.authorName && (
            <span>Oleh {a.authorId ? <Link href={`/penulis/${a.authorId}`}>{row.authorName}</Link> : row.authorName}</span>
          )}
          <span>{a.publishedAt ? `Terbit ${formatDateTime(a.publishedAt)}` : "Belum terbit"}</span>
          {updated && <span>Diperbarui {formatDateTime(a.updatedAt)}</span>}
          <span>{readMinutes(a.body)} menit baca</span>
        </div>
        {!preview && <ArticleTools url={`${SITE}/berita/${a.slug}`} title={a.title} />}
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
            fetchPriority={preview ? undefined : "high"}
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
          b.type === "img" ? <BodyFigure key={i} b={b} />
          : b.type === "h2" ? <h2 key={i}><InlineText text={b.text} /></h2>
          : b.type === "quote" ? <blockquote key={i}><InlineText text={b.text} /></blockquote>
          : b.type === "list" ? <ul key={i}>{b.items.map((it, j) => <li key={j}><InlineText text={it} /></li>)}</ul>
          : <p key={i}><InlineText text={b.text} /></p>,
        )}
      </div>

      {topics.length > 0 && (
        <nav className="topics-wrap" aria-label="Topik">
          <h2 className="topics-h">Topik</h2>
          <ul className="topics">
            {topics.map((t) => <li key={t.slug}><Link href={`/topik/${t.slug}`}>{t.name}</Link></li>)}
          </ul>
        </nav>
      )}

      {a.correctionNote && (
        <aside className="correction" aria-label="Catatan koreksi">
          <strong>Catatan koreksi{a.correctionAt ? `, ${formatDate(a.correctionAt)}` : ""}</strong>
          {a.correctionNote}
        </aside>
      )}
    </article>
  );
}
