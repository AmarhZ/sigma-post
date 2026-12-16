import { createHash } from "node:crypto";

/**
 * Pembersihan dan pengelompokan galat. Fungsi murni.
 * Prinsip: yang disimpan cukup untuk mencari penyebabnya, dan tidak membawa data orang.
 */

const MAX_MESSAGE = 300;
const MAX_STACK = 1200;
const MAX_PATH = 200;

/** Pesan galat tanpa nilai: kueri Drizzle menyertakan "params:", dan pesan lain bisa memuat email atau alamat basis data. */
export function sanitizeMessage(raw: unknown): string {
  let m = String(raw ?? "");
  const cut = m.search(/\bparams:/i);
  if (cut >= 0) m = m.slice(0, cut);
  m = m
    .replace(/postgres(?:ql)?:\/\/\S+/gi, "[alamat-basis-data]")
    .replace(/[\w.+'-]+@[\w-]+(?:\.[\w-]+)+/g, "[email]")
    .replace(/\b(password|passwd|secret|token|apikey|api_key|authorization)\b\s*[=:]\s*\S+/gi, "$1=[dihapus]")
    .replace(/\bBearer\s+[\w.~+/=-]+/gi, "Bearer [dihapus]")
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return m.slice(0, MAX_MESSAGE) || "(tanpa pesan)";
}

/** Tumpukan panggilan: paling banyak 8 baris, jalur berkas dipendekkan, alamat tanpa parameter. */
export function sanitizeStack(raw: unknown): string {
  const lines = String(raw ?? "")
    .split("\n")
    .map((l) => l.trim())
    // Hanya baris bingkai ("at fn (berkas:1:2)" atau "fn@berkas:1:2"); baris pesan galat tidak ikut, karena bisa memuat data.
    .filter((l) => /^at\s/.test(l) || /^\S*@\S+:\d+(:\d+)?$/.test(l))
    .slice(0, 8)
    .map((l) =>
      l
        .replace(/file:\/\/\/?/g, "")
        .replace(/(?:[A-Za-z]:)?(?:\/[\w.@+-]+)*\/(\.next|node_modules|src|app)\//g, "$1/")
        .replace(/(https?:\/\/[^\s)?#]+)[?#][^\s)]*/g, "$1")
        .replace(/[\w.+'-]+@[\w-]+(?:\.[\w-]+)+/g, "[email]"),
    );
  return lines.join("\n").slice(0, MAX_STACK);
}

/** Jalur halaman saja: tanpa parameter dan fragmen (bisa memuat kata pencarian atau token). */
export function sanitizePath(raw: unknown): string {
  let p = String(raw ?? "").split(/[?#]/)[0].trim();
  if (!p.startsWith("/")) return "/";
  p = p.replace(/[\u0000-\u001f\u007f]/g, "");
  return p.slice(0, MAX_PATH) || "/";
}

/** Sidik jari: sumber + pesan tanpa angka + berkas dan fungsi bingkai pertama tanpa nomor baris. Galat yang sama jatuh ke satu kelompok. */
export function fingerprint(source: string, message: string, stack: string): string {
  const norm = message.toLowerCase().replace(/\b[0-9a-f]{8,}\b/g, "#").replace(/\d+/g, "#").slice(0, 160);
  const frame = stack.split("\n")[0] ?? "";
  const fn = /^at\s+([^\s(]+)/.exec(frame)?.[1] ?? "";
  const file = /([\w.-]+\.(?:js|ts|tsx|mjs))/.exec(frame)?.[1] ?? "";
  return createHash("sha256").update(`${source}|${norm}|${fn}|${file}`).digest("hex").slice(0, 16);
}

const NOISE = [
  /ResizeObserver loop/i,
  /^Script error\.?$/i,
  /Non-Error promise rejection/i,
  /Failed to fetch|NetworkError when attempting|Load failed|The network connection was lost|The user aborted a request|AbortError/i,
  /chrome-extension:|moz-extension:|safari-(?:web-)?extension:|webkit-masked-url/i,
  /ChunkLoadError|Loading chunk \d+ failed/i, // pembaca memakai tab lama setelah deploy baru
];

/** Galat dari browser yang bukan salah situs: ekstensi, jaringan pembaca, skrip asing, tab lama. */
export function isNoise(message: string, stack: string): boolean {
  if (!message.trim()) return true;
  return NOISE.some((re) => re.test(message) || re.test(stack));
}

/** Webhook hanya boleh https, atau http ke komputer sendiri (untuk uji). */
export function validWebhook(url: string | undefined): url is string {
  if (!url) return false;
  try {
    const u = new URL(url);
    return u.protocol === "https:" || (u.protocol === "http:" && ["localhost", "127.0.0.1"].includes(u.hostname));
  } catch {
    return false;
  }
}
