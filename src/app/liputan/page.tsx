import type { Metadata } from "next";
import Link from "next/link";
import { SitePage } from "@/components/SitePage";
import { Empty } from "@/components/Cards";
import { publishDue } from "@/lib/queries";
import { listSeriesPublic } from "@/lib/series-store";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Liputan khusus",
  description: "Kumpulan berita Sigma Post tentang satu peristiwa atau tema, diurutkan dari yang paling awal.",
  alternates: { canonical: "/liputan" },
};

export default async function Liputan() {
  await publishDue();
  const rows = await listSeriesPublic();
  return (
    <SitePage>
      <div className="wrap">
        <header style={{ margin: "32px 0 8px", borderTop: "3px solid var(--ink)", paddingTop: 12 }}>
          <p className="kicker">Sigma Post</p>
          <h1 style={{ fontSize: 40 }}>Liputan khusus</h1>
          <p className="meta" style={{ marginTop: 6 }}>Berita yang berjalan lama, dikumpulkan dalam satu tempat.</p>
        </header>
        {rows.length === 0 ? (
          <Empty title="Belum ada liputan khusus"><p>Liputan akan muncul di sini setelah redaksi menerbitkannya.</p></Empty>
        ) : (
          <ul className="series-list" style={{ marginTop: 24, maxWidth: 760 }}>
            {rows.map((s) => (
              <li key={s.slug}>
                <h2><Link href={`/liputan/${s.slug}`}>{s.title}</Link></h2>
                {s.description && <p>{s.description}</p>}
                <p className="meta">{s.count} berita, terakhir {formatDate(s.lastAt)}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </SitePage>
  );
}
