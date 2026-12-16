import { classifySource, isBot } from "@/lib/analytics";
import { recordView } from "@/lib/analytics-store";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) return new Response(null, { status: 400 });
  // Robot tidak dihitung sebagai pembaca.
  if (isBot(req.headers.get("user-agent"))) return new Response(null, { status: 204 });
  try {
    // "r" hanya nama host perujuk dari browser pembaca. Yang disimpan hanya jenis sumbernya.
    const ref = new URL(req.url).searchParams.get("r");
    const siteHost = req.headers.get("host") ?? "";
    await recordView(id, classifySource(ref, siteHost));
  } catch {
    // Hitungan baca tidak boleh membuat halaman gagal; satu hitungan yang terlewat tidak berarti.
  }
  return new Response(null, { status: 204 });
}
