/** Aturan laporan kesalahan dari pembaca. Fungsi murni supaya mudah diuji. */
export const KINDS = [
  { id: "fakta", label: "Fakta atau angka yang keliru" },
  { id: "ketik", label: "Salah ketik atau tata bahasa" },
  { id: "foto", label: "Foto atau keterangan foto" },
  { id: "lainnya", label: "Lainnya" },
] as const;

export type Kind = (typeof KINDS)[number]["id"];
export const MESSAGE_MIN = 10;
export const MESSAGE_MAX = 1000;
export const CONTACT_MAX = 120;

export type ReportInput = { kind: unknown; message: unknown; contact: unknown };
export type Clean = { kind: Kind; message: string; contact: string };

// Karakter yang dibolehkan sengaja sempit: tanpa ?, &, =, atau spasi, supaya tidak bisa menyisipkan parameter ke tautan mailto di kotak masuk redaksi.
const EMAIL = /^[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;

/** Menyatukan spasi, membuang karakter kendali, dan memotong. Baris baru dipertahankan sebagai satu spasi. */
function tidy(v: unknown, max: number): string {
  return String(v ?? "")
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export function validateReport(input: ReportInput): { ok: true; value: Clean } | { ok: false; error: string } {
  const kind = KINDS.find((k) => k.id === input.kind)?.id;
  if (!kind) return { ok: false, error: "Pilih jenis kesalahan." };
  const message = tidy(input.message, MESSAGE_MAX);
  if (message.length < MESSAGE_MIN) return { ok: false, error: `Jelaskan kesalahannya, minimal ${MESSAGE_MIN} karakter.` };
  const contact = tidy(input.contact, CONTACT_MAX);
  if (contact && !EMAIL.test(contact)) return { ok: false, error: "Alamat email tidak valid. Kosongkan bila tidak ingin dihubungi." };
  return { ok: true, value: { kind, message, contact } };
}

export const STATUSES = [
  { id: "baru", label: "Baru" },
  { id: "selesai", label: "Sudah ditindaklanjuti" },
  { id: "ditolak", label: "Ditolak" },
] as const;

export type Status = (typeof STATUSES)[number]["id"];
export const kindLabel = (k: string) => KINDS.find((x) => x.id === k)?.label ?? k;

/** Laporan yang sudah ditangani dihapus setelah ini (hari), termasuk email pelapornya. */
export const RETENTION_DAYS = 180;
