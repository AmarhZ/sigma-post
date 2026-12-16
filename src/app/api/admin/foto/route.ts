import { getUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { ImageError, MAX_BYTES, processImage } from "@/lib/images";
import { newImageId, saveImage, StorageUnavailable } from "@/lib/storage";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const json = (body: unknown, status = 200) => Response.json(body, { status });

export async function POST(req: Request) {
  // Cookie sesi SameSite=Lax sudah menolak kiriman lintas situs. Origin diperiksa sebagai lapisan kedua.
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return json({ error: "Asal permintaan tidak sah." }, 403);

  const user = await getUser();
  if (!user) return json({ error: "Sesi berakhir. Masuk lagi." }, 401);
  if (!can(user.role, "write")) return json({ error: "Peran Anda tidak boleh mengunggah foto." }, 403);

  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_BYTES + 64 * 1024) return json({ error: "Ukuran foto maksimal 4 MB." }, 413);

  let file: File | null = null;
  try {
    const f = (await req.formData()).get("foto");
    file = f instanceof File ? f : null;
  } catch {
    return json({ error: "Permintaan tidak bisa dibaca." }, 400);
  }
  if (!file) return json({ error: "Pilih satu berkas foto." }, 400);
  if (file.size > MAX_BYTES) return json({ error: "Ukuran foto maksimal 4 MB." }, 413);

  try {
    const out = await processImage(Buffer.from(await file.arrayBuffer()));
    const id = newImageId(out.width, out.height);
    const [url, thumbUrl] = await Promise.all([saveImage(out.large, "besar", id), saveImage(out.thumb, "kecil", id)]);
    return json({ url, thumbUrl, width: out.width, height: out.height });
  } catch (e) {
    if (e instanceof ImageError) return json({ error: e.message }, 422);
    if (e instanceof StorageUnavailable) return json({ error: e.message }, 503);
    console.error("Unggah foto gagal", e);
    return json({ error: "Unggah gagal. Coba lagi." }, 500);
  }
}
