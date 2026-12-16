import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { articleBySlug } from "@/lib/queries";
import { formatDate } from "@/lib/format";
import { SITE_NAME } from "@/lib/site";
import { clip, titleSize } from "@/lib/og";

export const dynamic = "force-dynamic";

/**
 * Kartu berbagi untuk berita tanpa foto utama (dipakai WhatsApp, X, Facebook).
 * Warna dan huruf mengikuti DESIGN.md: latar tint, bilah biru muda, judul Newsreader. Tanpa gradien atau bayangan.
 */
const W = 1200;
const H = 630;

// Berkas huruf ikut dikemas ke fungsi lewat outputFileTracingIncludes di next.config.ts.
let fontCache: Buffer | null = null;
async function loadFont(): Promise<Buffer> {
  fontCache ??= await readFile(path.join(process.cwd(), "src/assets/newsreader-700.woff"));
  return fontCache;
}

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const row = await articleBySlug(slug);
  if (!row) return new Response("Tidak ditemukan", { status: 404 });
  const { a } = row;

  const font = await loadFont();
  const title = clip(a.title, 160);
  const meta = [row.categoryName, formatDate(a.publishedAt)].filter(Boolean).join("  |  ");

  return new ImageResponse(
    (
      <div style={{ width: W, height: H, display: "flex", flexDirection: "column", background: "#E0F2FE", color: "#0B2540" }}>
        <div style={{ display: "flex", alignItems: "center", height: 96, padding: "0 72px", background: "#7DD3FC", fontSize: 38, fontWeight: 700, fontFamily: "Newsreader" }}>
          {SITE_NAME}
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center", padding: "0 72px" }}>
          <div style={{ display: "flex", height: 8, width: 120, background: "#0369A1", marginBottom: 36 }} />
          <div style={{ display: "flex", fontSize: titleSize(title.length), lineHeight: 1.15, fontWeight: 700, fontFamily: "Newsreader" }}>{title}</div>
        </div>
        <div style={{ display: "flex", height: 88, alignItems: "center", padding: "0 72px", fontSize: 28, color: "#2F4A63", borderTop: "2px solid #BAE6FD", fontFamily: "Newsreader" }}>
          {meta}
        </div>
      </div>
    ),
    {
      width: W,
      height: H,
      fonts: [{ name: "Newsreader", data: font, weight: 700, style: "normal" }],
      headers: { "cache-control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400" },
    },
  );
}
