/** Fungsi murni untuk analitik redaksi: klasifikasi sumber, penyaring bot, kunci hari, dan deret harian. */

export type Source = "langsung" | "pencarian" | "sosial" | "internal" | "lainnya";

export const SOURCES: { id: Source; label: string }[] = [
  { id: "langsung", label: "Langsung atau tidak diketahui" },
  { id: "pencarian", label: "Mesin pencari" },
  { id: "sosial", label: "Media sosial dan pesan" },
  { id: "internal", label: "Dari halaman Sigma Post lain" },
  { id: "lainnya", label: "Situs lain" },
];

const SEARCH = ["google.", "bing.com", "duckduckgo.com", "yahoo.", "yandex.", "baidu.com", "ecosia.org", "brave.com", "startpage.com"];
const SOCIAL = [
  "facebook.com", "fb.com", "fb.me", "instagram.com", "t.co", "twitter.com", "x.com", "wa.me", "whatsapp.com",
  "telegram.org", "t.me", "tiktok.com", "youtube.com", "youtu.be", "linkedin.com", "lnkd.in", "reddit.com", "threads.net", "line.me",
];

const hostMatches = (host: string, needle: string) =>
  needle.endsWith(".") ? host.split(".").includes(needle.slice(0, -1)) : host === needle || host.endsWith(`.${needle}`);

/**
 * Mengubah nama host perujuk menjadi satu dari lima jenis. Hanya jenis yang disimpan, bukan alamatnya.
 * `ref` datang dari browser pembaca sehingga dianggap tidak tepercaya: diperiksa bentuknya dan dibatasi panjangnya.
 */
export function classifySource(ref: string | null | undefined, siteHost: string): Source {
  const raw = (ref ?? "").trim().toLowerCase();
  const host = raw.replace(/^www\./, "");
  if (!host || host.length > 120 || !/^[a-z0-9.-]+$/.test(host)) return "langsung";
  const site = siteHost.toLowerCase().replace(/^www\./, "").replace(/:\d+$/, "");
  if (host === site) return "internal";
  if (SEARCH.some((n) => hostMatches(host, n))) return "pencarian";
  if (SOCIAL.some((n) => hostMatches(host, n))) return "sosial";
  return "lainnya";
}

const BOT = /bot|crawl|spider|slurp|headless|preview|facebookexternalhit|lighthouse|pingdom|uptime|monitor|curl|wget|python-requests|httpclient/i;

export function isBot(userAgent: string | null | undefined): boolean {
  return !userAgent || BOT.test(userAgent);
}

/** Kunci hari YYYY-MM-DD menurut zona Asia/Jakarta. */
export function dayKey(d: Date): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** Daftar `n` kunci hari berurutan, dari yang tertua sampai hari ini. */
export function lastDays(n: number, now: Date): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) out.push(dayKey(new Date(now.getTime() - i * 86_400_000)));
  return out;
}

/** Menyusun deret lengkap: hari tanpa kunjungan bernilai 0. */
export function fillSeries(rows: { day: string; views: number }[], days: string[]): { day: string; views: number }[] {
  const map = new Map(rows.map((r) => [r.day, r.views]));
  return days.map((day) => ({ day, views: map.get(day) ?? 0 }));
}

export const RANGES = [7, 30, 90] as const;
export type Range = (typeof RANGES)[number];

export function parseRange(raw: string | undefined): Range {
  const n = Number(raw);
  return (RANGES as readonly number[]).includes(n) ? (n as Range) : 30;
}

/** Perubahan dibanding periode sebelumnya, dalam persen bulat. null bila periode sebelumnya nol (tidak bisa dibandingkan). */
export function changePercent(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

/** Batas atas sumbu: pembulatan ke angka "cantik" (1, 2, 5 x 10^n) di atas nilai terbesar. */
export function niceMax(max: number): number {
  if (max <= 0) return 4;
  const pow = 10 ** Math.floor(Math.log10(max));
  for (const m of [1, 2, 5, 10]) if (m * pow >= max) return m * pow;
  return 10 * pow;
}
