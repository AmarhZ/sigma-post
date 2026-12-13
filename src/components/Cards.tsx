import Link from "next/link";
import type { Card as CardT } from "@/lib/queries";
import { formatDate } from "@/lib/format";
import { splitHighlight } from "@/lib/content";

export function Kicker({ c }: { c: Pick<CardT, "categorySlug" | "categoryName" | "kind"> }) {
  if (!c.categoryName) return null;
  return (
    <Link href={`/kategori/${c.categorySlug}`} className="kicker">
      {c.kind === "opini" ? "Opini" : c.categoryName}
    </Link>
  );
}

function Thumb({ c, eager }: { c: CardT; eager?: boolean }) {
  if (!c.imageUrl) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      className="thumb"
      src={c.imageThumbUrl || c.imageUrl}
      alt={c.imageAlt}
      width={c.imageThumbUrl ? 640 : 600}
      height={c.imageThumbUrl && c.imageWidth ? Math.round((640 * c.imageHeight) / c.imageWidth) : 400}
      loading={eager ? undefined : "lazy"}
      fetchPriority={eager ? "high" : undefined}
    />
  );
}

export function Card({ c }: { c: CardT }) {
  return (
    <article className="card">
      <Thumb c={c} />
      <Kicker c={c} />
      <h3><Link href={`/berita/${c.slug}`}>{c.title}</Link></h3>
      {c.summary && <p className="sum">{c.summary}</p>}
      <p className="meta">{formatDate(c.publishedAt)}</p>
    </article>
  );
}

export function Row({ c, query }: { c: CardT; query?: string }) {
  const hl = (t: string) =>
    query ? splitHighlight(t, query).map((p, i) => (p.hit ? <mark key={i}>{p.text}</mark> : p.text)) : t;
  return (
    <article className={`row${c.imageUrl ? "" : " no-thumb"}`}>
      <Thumb c={c} />
      <div style={{ display: "grid", gap: 0 }}>
        <Kicker c={c} />
        <h3><Link href={`/berita/${c.slug}`}>{hl(c.title)}</Link></h3>
        {c.summary && <p className="sum" style={{ color: "var(--ink-2)", marginTop: 4 }}>{hl(c.summary)}</p>}
        <p className="meta">{formatDate(c.publishedAt)}{c.authorName ? `, ${c.authorName}` : ""}</p>
      </div>
    </article>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="state" role="status">
      <h2>{title}</h2>
      {children}
    </div>
  );
}

export function SectionHead({ title, href, linkText, id }: { title: string; href?: string; linkText?: string; id?: string }) {
  return (
    <div className="section-head">
      <h2 id={id}>{title}</h2>
      {href && <Link href={href}>{linkText ?? "Lihat semua"}</Link>}
    </div>
  );
}

export function Pager({ page, pages, hrefFor }: { page: number; pages: number; hrefFor: (p: number) => string }) {
  if (pages <= 1) return null;
  const nums = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1);
  return (
    <nav className="pager" aria-label="Halaman">
      {page > 1 && <Link href={hrefFor(page - 1)} rel="prev">Sebelumnya</Link>}
      {nums.map((n, i) => (
        <span key={n} style={{ display: "contents" }}>
          {i > 0 && n - nums[i - 1] > 1 && <span aria-hidden="true" style={{ border: 0, minWidth: 0 }}>...</span>}
          {n === page ? <span aria-current="page">{n}</span> : <Link href={hrefFor(n)} aria-label={`Halaman ${n}`}>{n}</Link>}
        </span>
      ))}
      {page < pages && <Link href={hrefFor(page + 1)} rel="next">Berikutnya</Link>}
    </nav>
  );
}

export function PopularList({ items }: { items: CardT[] }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby="pop-h">
      <div className="section-head"><h2 id="pop-h">Terpopuler</h2></div>
      <ol className="rank">
        {items.map((p) => (
          <li key={p.id}><Link href={`/berita/${p.slug}`}>{p.title}</Link></li>
        ))}
      </ol>
    </section>
  );
}
