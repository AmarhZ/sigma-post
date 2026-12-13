export const SITE = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
export const SITE_NAME = "Sigma Post";
export const SITE_DESC = "Berita terkini dari ruang redaksi Sigma Post.";

/** Mengubah alamat relatif (misalnya /uploads/x.webp) menjadi alamat penuh. */
export function absolute(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `${SITE}${url.startsWith("/") ? "" : "/"}${url}`;
}

export function xmlEscape(s: string): string {
  return s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!);
}

/** JSON untuk disisipkan di <script type="application/ld+json">; tanda < diloloskan agar tidak menutup tag. */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
