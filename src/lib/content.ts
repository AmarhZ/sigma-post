import { bodyImage, bodyImageProblems, parseImageLine, type BodyImage } from "./body-images";

export type Block =
  | { type: "img"; alt: string; caption: string; image: BodyImage }
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "quote"; text: string }
  | { type: "list"; items: string[] };

/**
 * Isi berita ditulis sebagai teks biasa. Paragraf dipisah baris kosong.
 * "## " membuka subjudul, "> " kutipan, "- " butir daftar, ![alt](alamat "keterangan") foto unggahan.
 */
export function parseBody(body: string): Block[] {
  return body
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk): Block => {
      const ref = parseImageLine(chunk);
      const image = ref ? bodyImage(ref.url) : null;
      if (ref && image) return { type: "img", alt: ref.alt, caption: ref.caption, image };
      if (chunk.startsWith("## ")) return { type: "h2", text: chunk.slice(3).trim() };
      if (chunk.startsWith("> ")) {
        return { type: "quote", text: chunk.split("\n").map((l) => l.replace(/^>\s?/, "")).join(" ").trim() };
      }
      if (chunk.split("\n").every((l) => l.startsWith("- "))) {
        return { type: "list", items: chunk.split("\n").map((l) => l.slice(2).trim()) };
      }
      return { type: "p", text: chunk.replace(/\n/g, " ") };
    });
}

export function splitHighlight(text: string, query: string): { text: string; hit: boolean }[] {
  const terms = query.trim().split(/\s+/).filter((t) => t.length > 1);
  if (!terms.length) return [{ text, hit: false }];
  const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const re = new RegExp(`(${escaped.join("|")})`, "gi");
  // split() dengan grup penangkap menaruh kecocokan di indeks ganjil.
  return text
    .split(re)
    .map((part, i) => ({ text: part, hit: i % 2 === 1 }))
    .filter((p) => p.text !== "");
}

export type Checklist = { id: string; label: string; ok: boolean }[];

export function publishChecklist(a: {
  title: string; summary: string; body: string; imageUrl: string; imageAlt: string; imageCaption: string; categoryId: number | null;
}): Checklist {
  const photos = bodyImageProblems(a.body);
  return [
    { id: "title", label: "Judul terisi", ok: a.title.trim().length > 0 },
    { id: "summary", label: "Ringkasan terisi", ok: a.summary.trim().length > 0 },
    { id: "body", label: "Isi berita terisi", ok: a.body.trim().length > 0 },
    { id: "category", label: "Kategori dipilih", ok: a.categoryId !== null },
    { id: "caption", label: "Keterangan foto terisi (jika ada foto)", ok: !a.imageUrl.trim() || a.imageCaption.trim().length > 0 },
    { id: "alt", label: "Teks alternatif foto terisi (jika ada foto)", ok: !a.imageUrl.trim() || a.imageAlt.trim().length > 0 },
    { id: "bodyphotos", label: "Foto di isi berita hasil unggahan dan punya teks alternatif", ok: photos.invalid === 0 && photos.noAlt === 0 },
  ];
}
