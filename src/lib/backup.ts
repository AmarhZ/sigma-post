/** Fungsi murni untuk ekspor dan cadangan. */

export const BACKUP_FORMAT = "sigma-post-cadangan";
export const BACKUP_VERSION = 1;

/**
 * Satu sel CSV. Sel yang diawali = + - @ tab atau CR diberi apostrof di depan: kalau tidak, Excel dan Sheets
 * menjalankannya sebagai rumus ("=HYPERLINK(...)" dari judul berita bisa membocorkan data saat file dibuka).
 */
export function csvCell(v: unknown): string {
  let s = v === null || v === undefined ? "" : v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV dengan BOM UTF-8 (supaya Excel membaca huruf non-ASCII dengan benar) dan akhir baris CRLF. */
export function toCsv(columns: { key: string; label: string }[], rows: Record<string, unknown>[]): string {
  const head = columns.map((c) => csvCell(c.label)).join(",");
  const lines = rows.map((r) => columns.map((c) => csvCell(r[c.key])).join(","));
  return `﻿${[head, ...lines].join("\r\n")}\r\n`;
}

/** Nama berkas unduhan: tanggal menurut zona Jakarta, hanya huruf kecil, angka, dan tanda hubung. */
export function backupFileName(now: Date, kind: "json" | "csv"): string {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return `sigma-post-${kind === "json" ? "cadangan" : "berita"}-${day}.${kind}`;
}

/** Pengguna untuk cadangan: tanpa hash kata sandi, rahasia dan kode pemulihan dua langkah, maupun versi sesi. */
export function safeUser(u: { id: number; name: string; email: string; role: string; active: boolean; bio: string; createdAt: Date }) {
  return { id: u.id, name: u.name, email: u.email, role: u.role, active: u.active, bio: u.bio, createdAt: u.createdAt };
}
