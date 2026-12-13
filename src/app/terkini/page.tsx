import type { Metadata } from "next";
import { SitePage } from "@/components/SitePage";
import { Empty, Pager, Row } from "@/components/Cards";
import { countByCategory, listLatestPage, publishDue } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Terkini", alternates: { canonical: "/terkini" } };
const PER = 10;

export default async function Terkini({ searchParams }: { searchParams: Promise<{ halaman?: string }> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number.parseInt(sp.halaman ?? "1", 10) || 1);
  await publishDue();
  const [rows, total] = await Promise.all([listLatestPage(PER, (page - 1) * PER), countByCategory(null)]);
  const pages = Math.max(1, Math.ceil(total / PER));
  return (
    <SitePage current="terkini">
      <div className="wrap" style={{ maxWidth: 860 }}>
        <h1 style={{ fontSize: 36, margin: "32px 0 8px" }}>Terkini</h1>
        <p className="meta" style={{ marginBottom: 24 }}>{total} berita terbit</p>
        {rows.length ? (
          <div className="list">{rows.map((c) => <Row key={c.id} c={c} />)}</div>
        ) : (
          <Empty title="Belum ada berita yang terbit">
            <p>Halaman ini terisi saat redaksi menerbitkan berita pertama.</p>
          </Empty>
        )}
        <Pager page={page} pages={pages} hrefFor={(p) => `/terkini?halaman=${p}`} />
      </div>
    </SitePage>
  );
}
