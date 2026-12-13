import { readFile } from "node:fs/promises";
import path from "node:path";
import { LOCAL_DIR } from "@/lib/storage";

export const dynamic = "force-dynamic";

// Hanya untuk pengembangan lokal. Di produksi foto disajikan langsung oleh Vercel Blob.
export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (!/^[a-z0-9-]+\.webp$/.test(name)) return new Response("Tidak ditemukan", { status: 404 });
  try {
    const buf = await readFile(path.join(LOCAL_DIR, name));
    return new Response(new Uint8Array(buf), {
      headers: { "content-type": "image/webp", "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff" },
    });
  } catch {
    return new Response("Tidak ditemukan", { status: 404 });
  }
}
