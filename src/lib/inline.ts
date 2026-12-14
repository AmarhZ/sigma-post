export type Inline =
  | { type: "text"; text: string }
  | { type: "strong"; text: string }
  | { type: "em"; text: string }
  | { type: "link"; text: string; href: string };

/** Hanya alamat web (http, https) dan alamat di situs ini yang boleh jadi tautan. */
export function safeHref(u: string): boolean {
  return /^https?:\/\/[^\s]+$/i.test(u) || /^\/(?!\/)[^\s]*$/.test(u);
}

const TOKEN = /\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*([^*\n]+)\*\*|\*([^*\s][^*\n]*?)\*/g;

/**
 * Tanda yang didukung di dalam teks berita: **tebal**, *miring*, dan [teks](alamat).
 * Hasilnya daftar potongan, bukan HTML, jadi isi berita tidak pernah bisa menyisipkan markup.
 */
export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  const push = (t: string) => { if (t) out.push({ type: "text", text: t }); };
  for (const m of text.matchAll(TOKEN)) {
    const at = m.index ?? 0;
    if (m[1] !== undefined) {
      if (!safeHref(m[2])) continue; // alamat tidak aman: biarkan tampil apa adanya sebagai teks
      push(text.slice(last, at));
      out.push({ type: "link", text: m[1], href: m[2] });
    } else if (m[3] !== undefined) {
      push(text.slice(last, at));
      out.push({ type: "strong", text: m[3] });
    } else {
      push(text.slice(last, at));
      out.push({ type: "em", text: m[4] });
    }
    last = at + m[0].length;
  }
  push(text.slice(last));
  return out;
}

/** Teks polos tanpa tanda, untuk hitung kata dan cuplikan. */
export function stripInline(text: string): string {
  return parseInline(text).map((p) => p.text).join("");
}
