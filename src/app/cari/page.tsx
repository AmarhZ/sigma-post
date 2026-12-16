import type { Metadata } from "next";
import { SitePage } from "@/components/SitePage";
import { Empty, Pager, Row } from "@/components/Cards";
import { categoriesList, publishDue, search } from "@/lib/queries";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pencarian", robots: { index: false, follow: true } };
const PER = 8;

type SP = { q?: string; kategori?: string; urut?: string; halaman?: string };

export default async function Cari({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const sort = sp.urut === "terbaru" ? "terbaru" : "relevan";
  const kategori = sp.kategori || undefined;
  const page = Math.max(1, Number.parseInt(sp.halaman ?? "1", 10) || 1);
  const cats = await categoriesList();
  let result: Awaited<ReturnType<typeof search>> | null = null;
  if (q) {
    await publishDue();
    result = await search(q, { category: kategori, sort, limit: PER, offset: (page - 1) * PER });
  }
  const pages = result ? Math.max(1, Math.ceil(result.total / PER)) : 1;
  const qs = (p: number) =>
    "/cari?" + new URLSearchParams({ q, ...(kategori ? { kategori } : {}), urut: sort, halaman: String(p) }).toString();

  return (
    <SitePage>
      <div className="wrap" style={{ maxWidth: 860 }}>
        <h1 style={{ fontSize: 36, margin: "32px 0 16px" }}>{q ? `Hasil untuk “${q}”` : "Pencarian"}</h1>
        <form action="/cari" role="search">
          <div className="field">
            <label htmlFor="q-main">Kata kunci</label>
            <input id="q-main" type="search" name="q" defaultValue={q} autoComplete="off" />
          </div>
          <div className="filters">
            <div className="field">
              <label htmlFor="urut">Urutkan</label>
              <select id="urut" name="urut" defaultValue={sort}>
                <option value="relevan">Paling sesuai</option>
                <option value="terbaru">Terbaru</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="kat">Kategori</label>
              <select id="kat" name="kategori" defaultValue={kategori ?? ""}>
                <option value="">Semua kategori</option>
                {cats.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
              </select>
            </div>
            <button className="btn" type="submit" style={{ marginBottom: 0 }}>Cari</button>
          </div>
        </form>

        <div style={{ marginTop: 24 }} aria-live="polite">
          {!q && (
            <Empty title="Ketik kata kunci untuk mulai mencari">
              <p>Pencarian memeriksa judul, ringkasan, dan isi berita yang sudah terbit. Awalan kata cukup, misalnya “pemil” menemukan “pemilu”.</p>
            </Empty>
          )}
          {q && result && result.total === 0 && (
            <Empty title={`Tidak ada berita yang cocok dengan “${q}”`}>
              <p>Coba kata kunci yang lebih pendek, periksa ejaan, atau pilih Semua kategori.</p>
            </Empty>
          )}
          {q && result && result.total > 0 && (
            <>
              <p className="meta" style={{ marginBottom: 8 }}>
                {result.similar ? `Tidak ada yang cocok persis. ${result.total} judul yang mirip dengan “${q}”` : `${result.total} hasil`}
              </p>
              <div className="list">{result.rows.map((c) => <Row key={c.id} c={c} query={q} />)}</div>
              <Pager page={page} pages={pages} hrefFor={qs} />
            </>
          )}
        </div>
      </div>
    </SitePage>
  );
}
