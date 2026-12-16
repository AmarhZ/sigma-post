/** Fungsi murni untuk pencarian ruang redaksi. */

/** Mengubah teks pencarian menjadi pola ILIKE yang aman: %, _, dan \ dibuat harfiah. */
export function likePattern(q: string): string {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/** Nomor berita dari "#12" atau "12"; null bila bukan nomor. */
export function articleIdFrom(q: string): number | null {
  const m = /^#?(\d{1,9})$/.exec(q.trim());
  return m ? Number(m[1]) : null;
}

export const HIT_START = "\u0002";
export const HIT_STOP = "\u0003";

export type SnippetPart = { text: string; hit: boolean };

/**
 * Cuplikan dari ts_headline (kata cocok dibungkus HIT_START dan HIT_STOP) menjadi potongan teks biasa.
 * Penanda sintaks isi berita (tebal, miring, tautan, foto, subjudul) dibuang agar cuplikan terbaca. Tidak pernah menghasilkan HTML.
 */
export function snippetParts(raw: string): SnippetPart[] {
  const plain = raw
    .replace(/!\[[^\]\n]*\]\([^)\n]*\)/g, " ")
    .replace(/\[([^\]\n]*)\]\([^)\n]*\)/g, "$1")
    .replace(/(\*\*|\*|^#{1,3} |^> |^- )/gm, "")
    .replace(/[\u0000-\u0001\u0004-\u001f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const out: SnippetPart[] = [];
  let hit = false;
  for (const piece of plain.split(new RegExp(`(${HIT_START}|${HIT_STOP})`))) {
    if (piece === HIT_START) hit = true;
    else if (piece === HIT_STOP) hit = false;
    else if (piece) out.push({ text: piece, hit });
  }
  return out;
}

export const MIN_QUERY = 2;
