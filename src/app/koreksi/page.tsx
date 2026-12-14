import type { Metadata } from "next";
import Link from "next/link";
import { SitePage } from "@/components/SitePage";
import { Empty, Pager } from "@/components/Cards";
import { corrections, countCorrections, publishDue } from "@/lib/queries";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Koreksi",
  description: "Daftar kesalahan yang kami temukan pada berita terbit dan perbaikannya.",
  alternates: { canonical: "/koreksi" },
};
const PER = 20;

export default async function Koreksi({ searchParams }: { searchParams: Promise<{ halaman?: string }> }) {
  const page = Math.max(1, Number.parseInt((await searchParams).halaman ?? "1", 10) || 1);
  await publishDue();
  const [rows, total] = await Promise.all([corrections(PER, (page - 1) * PER), countCorrections()]);
  const pages = Math.max(1, Math.ceil(total / PER));
  return (
    <SitePage>
      <div className="wrap">
        <header style={{ margin: "32px 0 8px", borderTop: "3px solid var(--ink)", paddingTop: 12 }}>
          <h1 style={{ fontSize: 40 }}>Koreksi</h1>
          <p className="author-bio">
            Bila kami keliru, kami memperbaikinya dan mencatatnya di sini. Setiap berita yang dikoreksi juga memuat catatan di bagian bawahnya.
          </p>
        </header>
        <div style={{ marginTop: 24, maxWidth: 760 }}>
          {rows.length ? (
            <ul className="correction-list">
              {rows.map((r) => (
                <li key={r.slug}>
                  <p className="meta">{r.categoryName ? `${r.categoryName}, ` : ""}dikoreksi {formatDate(new Date(r.at))}</p>
                  <h2><Link href={`/berita/${r.slug}`}>{r.title}</Link></h2>
                  <p className="note">{r.note}</p>
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="Belum ada koreksi"><p>Koreksi akan dicatat di halaman ini bila ada berita yang perlu diperbaiki.</p></Empty>
          )}
          <Pager page={page} pages={pages} hrefFor={(p) => `/koreksi?halaman=${p}`} />
        </div>
      </div>
    </SitePage>
  );
}
