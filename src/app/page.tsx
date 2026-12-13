import Link from "next/link";
import { SitePage } from "@/components/SitePage";
import { Card, Empty, Kicker, PopularList, Row, SectionHead } from "@/components/Cards";
import { byCategory, homepageData, latest, popular, publishDue } from "@/lib/queries";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  await publishDue();
  const hp = await homepageData();
  const used = [hp.featured?.id, ...hp.picks.map((p) => p.id)].filter((x): x is number => !!x);
  const [recent, ekonomi, teknologi, pop, opini] = await Promise.all([
    latest(4, used),
    byCategory("ekonomi", 3, 0, used),
    byCategory("teknologi", 3, 0, used),
    popular(5),
    latest(3, [], "opini"),
  ]);

  if (!hp.featured) {
    return (
      <SitePage current="beranda">
        <div className="wrap" style={{ marginTop: 32 }}>
          <h1 className="sr-only">Beranda</h1>
          <Empty title="Belum ada berita yang terbit">
            <p>Berita yang diterbitkan dari ruang redaksi akan tampil di sini.</p>
            <Link className="btn" href="/admin">Masuk ruang redaksi</Link>
          </Empty>
        </div>
      </SitePage>
    );
  }
  const f = hp.featured;
  return (
    <SitePage current="beranda">
      <div className="wrap">
        <h1 className="sr-only">Beranda Sigma Post</h1>
        {hp.tickerOn && hp.tickerText && (
          <p className="ticker">
            <strong>{hp.tickerText}</strong>
            <span>{recent[0] ? <Link href={`/berita/${recent[0].slug}`}>{recent[0].title}</Link> : "Belum ada pembaruan lain."}</span>
          </p>
        )}
        <div className={`hero-grid${f.imageUrl ? "" : " no-image"}`}>
          <article className="lead">
            {f.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                className="thumb"
                src={f.imageUrl}
                srcSet={f.imageThumbUrl ? `${f.imageThumbUrl} 640w, ${f.imageUrl} 1600w` : undefined}
                sizes="(min-width: 960px) 62vw, 100vw"
                alt={f.imageAlt}
                width={f.imageWidth || 1280}
                height={f.imageHeight || 720}
                fetchPriority="high"
              />
            )}
            <Kicker c={f} />
            <h2><Link href={`/berita/${f.slug}`}>{f.title}</Link></h2>
            {f.summary && <p className="sum">{f.summary}</p>}
            <p className="meta">{formatDate(f.publishedAt)}{f.authorName ? `, ${f.authorName}` : ""}</p>
          </article>
          <section aria-labelledby="terbaru-h">
            <SectionHead id="terbaru-h" title="Terbaru" href="/terkini" />
            <div className="list">
              {recent.length ? recent.map((c) => <Row key={c.id} c={c} />) : <p className="meta">Belum ada berita lain.</p>}
            </div>
          </section>
        </div>

        <div className="cols section">
          <div style={{ display: "grid", gap: 40 }}>
            {[{ t: "Ekonomi", s: "ekonomi", rows: ekonomi }, { t: "Teknologi", s: "teknologi", rows: teknologi }].map(
              (b) =>
                b.rows.length > 0 && (
                  <section key={b.s} aria-label={b.t}>
                    <SectionHead title={b.t} href={`/kategori/${b.s}`} />
                    <div className="grid-3">{b.rows.map((c) => <Card key={c.id} c={c} />)}</div>
                  </section>
                ),
            )}
          </div>
          <aside className="side" aria-label="Pilihan pembaca">
            <PopularList items={pop} />
            {opini.length > 0 && (
              <section aria-labelledby="op-h">
                <div className="section-head"><h2 id="op-h">Opini</h2></div>
                <div className="list">{opini.map((c) => <Row key={c.id} c={c} />)}</div>
              </section>
            )}
          </aside>
        </div>

        {hp.picks.length > 0 && (
          <section className="section" aria-labelledby="pilihan-h">
            <div className="section-head"><h2 id="pilihan-h">Pilihan Redaksi</h2></div>
            <div className="grid-4">{hp.picks.map((c) => <Card key={c.id} c={c} />)}</div>
          </section>
        )}
      </div>
    </SitePage>
  );
}
