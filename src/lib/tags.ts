import { slugify } from "./format";

export const MAX_TAGS = 5;
export const MAX_TAG_LENGTH = 40;

export type TagInput = { name: string; slug: string };

/**
 * Mengubah isian "topik" (dipisah koma) menjadi daftar tag bersih:
 * spasi dirapikan, duplikat (menurut slug) dibuang, tag tanpa huruf atau angka latin diabaikan, paling banyak 5.
 */
export function parseTags(input: string): TagInput[] {
  const out: TagInput[] = [];
  const seen = new Set<string>();
  for (const raw of input.split(",")) {
    const name = raw.replace(/\s+/g, " ").trim().slice(0, MAX_TAG_LENGTH).trim();
    if (!name) continue;
    const slug = slugify(name);
    // slugify memberi "berita" bila tidak ada karakter latin; itu bukan tag yang dimaksud.
    if (slug === "berita" && name.toLowerCase() !== "berita") continue;
    if (seen.has(slug)) continue;
    seen.add(slug);
    out.push({ name, slug });
    if (out.length === MAX_TAGS) break;
  }
  return out;
}
