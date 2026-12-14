import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SitePage } from "@/components/SitePage";
import { Empty, Pager, PopularList, Row } from "@/components/Cards";
import { authorById, byAuthor, countByAuthor, popular, publishDue } from "@/lib/queries";

export const dynamic = "force-dynamic";
const PER = 8;

function parseId(raw: string): number | null {
  return /^\d{1,9}$/.test(raw) ? Number(raw) : null;
}

export async function generateMetadata({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ halaman?: string }> }): Promise<Metadata> {
  const id = parseId((await params).id);
  const a = id ? await authorById(id) : null;
  if (!a) return { title: "Penulis tidak ditemukan" };
  const page = Math.max(1, Number.parseInt((await searchParams).halaman ?? "1", 10) || 1);
  return {
    title: `${a.name}, penulis`,
    description: a.bio || `Tulisan ${a.name} di Sigma Post.`,
    alternates: { canonical: page > 1 ? `/penulis/${a.id}?halaman=${page}` : `/penulis/${a.id}` },
  };
}

export default async function Penulis({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ halaman?: string }> }) {
  const id = parseId((await params).id);
  if (!id) notFound();
  const page = Math.max(1, Number.parseInt((await searchParams).halaman ?? "1", 10) || 1);
  const author = await authorById(id);
  if (!author) notFound();
  await publishDue();
  const total = await countByAuthor(id);
  // Akun yang belum menerbitkan apa pun tidak punya halaman publik.
  if (total === 0) notFound();
  const [rows, pop] = await Promise.all([byAuthor(id, PER, (page - 1) * PER), popular(5)]);
  const pages = Math.max(1, Math.ceil(total / PER));
  return (
    <SitePage>
      <div className="wrap">
        <header style={{ margin: "32px 0 8px", borderTop: "3px solid var(--ink)", paddingTop: 12 }}>
          <p className="kicker">Penulis</p>
          <h1 style={{ fontSize: 40 }}>{author.name}</h1>
          {author.bio && <p className="author-bio">{author.bio}</p>}
          <p className="meta" style={{ marginTop: 6 }}>{total} tulisan terbit</p>
        </header>
        <div className="cols" style={{ marginTop: 24 }}>
          <div>
            {rows.length ? (
              <div className="list">{rows.map((c) => <Row key={c.id} c={c} />)}</div>
            ) : (
              <Empty title="Halaman ini kosong"><p>Tidak ada tulisan di halaman ini.</p></Empty>
            )}
            <Pager page={page} pages={pages} hrefFor={(p) => `/penulis/${id}?halaman=${p}`} />
          </div>
          <aside className="side" aria-label="Terpopuler"><PopularList items={pop} /></aside>
        </div>
      </div>
    </SitePage>
  );
}
