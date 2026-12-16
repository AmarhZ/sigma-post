/** Fungsi murni untuk tombol di atas kolom isi berita. Masukan dan keluaran: teks plus posisi seleksi. */
export type Sel = { value: string; start: number; end: number };

const PREFIXES = ["## ", "> ", "- "];

function stripPrefix(line: string): string {
  for (const p of PREFIXES) if (line.startsWith(p)) return line.slice(p.length);
  return line;
}

/** Batas paragraf (dipisah baris kosong) yang memuat seleksi. */
function blockBounds(value: string, start: number, end: number): [number, number] {
  const before = value.lastIndexOf("\n\n", Math.max(0, start - 1));
  const from = before === -1 || start === 0 ? 0 : before + 2;
  const after = value.indexOf("\n\n", end);
  const to = after === -1 ? value.length : after;
  return [Math.min(from, to), to];
}

export function toggleBlock(s: Sel, prefix: "## " | "> " | "- "): Sel {
  const [from, to] = blockBounds(s.value, s.start, s.end);
  const lines = s.value.slice(from, to).split("\n");
  const allHave = lines.every((l) => l.startsWith(prefix)) && lines.some((l) => l.length > prefix.length || l === prefix);
  let next: string[];
  if (allHave) next = lines.map((l) => l.slice(prefix.length));
  else if (prefix === "## ") next = ["## " + lines.map(stripPrefix).join(" ").trim()];
  else next = lines.map((l) => prefix + stripPrefix(l));
  const text = next.join("\n");
  const value = s.value.slice(0, from) + text + s.value.slice(to);
  return { value, start: from, end: from + text.length };
}

export function toggleInline(s: Sel, marker: "**" | "*", placeholder: string): Sel {
  const m = marker.length;
  const sel = s.value.slice(s.start, s.end);
  // Seleksi sudah memuat tanda di kedua ujung: lepas.
  if (sel.length > 2 * m && sel.startsWith(marker) && sel.endsWith(marker)) {
    const inner = sel.slice(m, sel.length - m);
    return { value: s.value.slice(0, s.start) + inner + s.value.slice(s.end), start: s.start, end: s.start + inner.length };
  }
  // Tanda ada tepat di luar seleksi: lepas. Untuk "*" abaikan bagian dari "**".
  const left = s.value.slice(s.start - m, s.start);
  const right = s.value.slice(s.end, s.end + m);
  const stray = marker === "*" && (s.value[s.start - 2] === "*" || s.value[s.end + 1] === "*");
  if (sel && left === marker && right === marker && !stray) {
    return { value: s.value.slice(0, s.start - m) + sel + s.value.slice(s.end + m), start: s.start - m, end: s.end - m };
  }
  const body = sel || placeholder;
  const value = s.value.slice(0, s.start) + marker + body + marker + s.value.slice(s.end);
  return { value, start: s.start + m, end: s.start + m + body.length };
}

/** Menyisipkan [teks](https://) dan memilih bagian alamat supaya langsung bisa diketik. */
export function insertLink(s: Sel): Sel {
  const label = s.value.slice(s.start, s.end) || "teks tautan";
  const url = "https://";
  const text = `[${label}](${url})`;
  const value = s.value.slice(0, s.start) + text + s.value.slice(s.end);
  const urlStart = s.start + label.length + 3;
  return { value, start: urlStart, end: urlStart + url.length };
}

/**
 * Menyisipkan satu baris foto sebagai paragraf sendiri, tepat setelah paragraf tempat kursor berada.
 * Kursor berakhir di baris foto itu.
 */
export function insertBlock(s: Sel, line: string): Sel {
  if (!s.value.trim()) return { value: line, start: line.length, end: line.length };
  const [, to] = blockBounds(s.value, s.start, s.end);
  const head = s.value.slice(0, to).replace(/\s+$/, "");
  const tail = s.value.slice(to);
  const value = `${head}\n\n${line}${tail.startsWith("\n\n") || tail === "" ? "" : "\n\n"}${tail}`;
  const at = head.length + 2 + line.length;
  return { value, start: at, end: at };
}
