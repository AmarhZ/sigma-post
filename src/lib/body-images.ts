/**
 * Foto di dalam isi berita ditulis sebagai satu paragraf sendiri: ![teks alternatif](alamat "keterangan").
 * Hanya foto hasil unggahan situs ini yang diterima (penyimpanan Blob atau /uploads), bukan alamat luar,
 * sehingga tidak ada pelacak pihak ketiga dan CSP (img-src) tetap rapat.
 *
 * Nama berkas membawa ukuran: besar-<lebar>x<tinggi>-<waktu>-<acak>.webp, dan pasangannya kecil-<sama>.webp.
 * Dari nama itu pembaca mendapat srcset dan ukuran tanpa kueri database.
 */
export type BodyImage = { src: string; thumb: string | null; width: number | null; height: number | null; thumbWidth: number | null };

const NAME = /^besar-(?:(\d{2,5})x(\d{2,5})-)?[a-z0-9]+-[0-9a-f]{8}\.webp$/;
const LOCAL = /^\/uploads\/([^/?#]+)$/;
const BLOB = /^https:\/\/[a-z0-9]+\.public\.blob\.vercel-storage\.com\/foto\/([^/?#]+)$/;

export function bodyImage(url: string): BodyImage | null {
  const m = LOCAL.exec(url) ?? BLOB.exec(url);
  if (!m) return null;
  const n = NAME.exec(m[1]);
  if (!n) return null;
  const width = n[1] ? Number(n[1]) : null;
  const height = n[2] ? Number(n[2]) : null;
  const thumb = width ? url.replace("/besar-", "/kecil-") : null;
  return { src: url, thumb, width, height, thumbWidth: width ? Math.min(640, width) : null };
}

export type BodyImageRef = { alt: string; url: string; caption: string };

const IMG_LINE = /^!\[([^\]\n]*)\]\(([^)\s]+)(?: "([^"\n]*)")?\)$/;

/** Mengurai satu paragraf bila isinya tepat satu foto; selain itu null. */
export function parseImageLine(chunk: string): BodyImageRef | null {
  const m = IMG_LINE.exec(chunk.trim());
  return m ? { alt: m[1].trim(), url: m[2], caption: (m[3] ?? "").trim() } : null;
}

/** Semua baris foto di isi berita (sah atau tidak), untuk daftar periksa dan pembersihan foto yatim. */
export function imageRefsIn(body: string): BodyImageRef[] {
  return body
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map(parseImageLine)
    .filter((r): r is BodyImageRef => r !== null);
}

/** Nama berkas (besar dan kecil) yang dipakai isi berita, supaya tidak dihapus sebagai yatim. */
export function usedFileNames(body: string): string[] {
  const names: string[] = [];
  for (const r of imageRefsIn(body)) {
    const info = bodyImage(r.url);
    if (!info) continue;
    const big = r.url.slice(r.url.lastIndexOf("/") + 1);
    names.push(big, big.replace(/^besar-/, "kecil-"));
  }
  return names;
}

/** Menyusun baris foto untuk disisipkan. Karakter yang merusak sintaks dibuang dari teks alternatif dan keterangan. */
export function imageMarkdown(alt: string, url: string, caption: string): string {
  const clean = (s: string, extra: RegExp) => s.replace(/\s+/g, " ").replace(extra, "").replace(/\s+/g, " ").trim();
  const a = clean(alt, /[\[\]]/g);
  const c = clean(caption, /"/g);
  return `![${a}](${url}${c ? ` "${c}"` : ""})`;
}

export function bodyImageProblems(body: string): { invalid: number; noAlt: number } {
  let invalid = 0;
  let noAlt = 0;
  for (const r of imageRefsIn(body)) {
    if (!bodyImage(r.url)) invalid++;
    else if (!r.alt) noAlt++;
  }
  return { invalid, noAlt };
}
