import { slugify } from "./format";

export const TITLE_MIN = 3;
export const TITLE_MAX = 100;
export const DESC_MAX = 400;

export type SeriesInput = { title: string; description: string; slug: string };

/** Judul dan deskripsi liputan khusus dirapikan dan diperiksa. Alamat (slug) dibuat dari judul. */
export function validateSeries(raw: { title: unknown; description: unknown }): { ok: true; value: SeriesInput } | { ok: false; error: string } {
  const title = typeof raw.title === "string" ? raw.title.replace(/\s+/g, " ").trim() : "";
  const description = typeof raw.description === "string" ? raw.description.replace(/\s+/g, " ").trim() : "";
  if (title.length < TITLE_MIN) return { ok: false, error: "judul-pendek" };
  if (title.length > TITLE_MAX) return { ok: false, error: "judul-panjang" };
  if (description.length > DESC_MAX) return { ok: false, error: "deskripsi-panjang" };
  const slug = slugify(title);
  // slugify memberi "berita" bila judul tidak memuat huruf latin atau angka; liputan seperti itu tidak punya alamat yang berarti.
  if (slug === "berita" && !/berita/i.test(title)) return { ok: false, error: "judul-tanpa-huruf" };
  return { ok: true, value: { title, description, slug } };
}

/** Posisi sebuah berita dalam urutan liputan: nomor (mulai 1), jumlah, serta berita sebelum dan sesudahnya. */
export function neighbours<T extends { id: number }>(items: T[], id: number): { index: number; total: number; prev: T | null; next: T | null } | null {
  const i = items.findIndex((x) => x.id === id);
  if (i < 0) return null;
  return { index: i + 1, total: items.length, prev: items[i - 1] ?? null, next: items[i + 1] ?? null };
}
