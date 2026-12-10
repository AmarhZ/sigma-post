const ZONE = "Asia/Jakarta";

export function formatDate(d: Date | null | undefined): string {
  if (!d) return "";
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: ZONE }).format(d);
}

export function formatDateTime(d: Date | null | undefined): string {
  if (!d) return "";
  const date = new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeZone: ZONE }).format(d);
  const time = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: ZONE }).format(d);
  return `${date}, ${time.replace(":", ".")} WIB`;
}

export function formatToday(): string {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "full", timeZone: ZONE }).format(new Date());
}

/** Format nilai untuk input datetime-local, dalam WIB. */
export function toLocalInput(d: Date | null | undefined): string {
  if (!d) return "";
  const p = new Intl.DateTimeFormat("sv-SE", {
    timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(d);
  return p.replace(" ", "T");
}

/** Nilai datetime-local dianggap WIB (UTC+7, tanpa waktu musim panas). */
export function fromLocalInput(v: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v)) return null;
  const d = new Date(`${v}:00+07:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function readMinutes(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

export function slugify(s: string): string {
  const base = s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
  return base || "berita";
}

export function relativeTime(d: Date): string {
  const diff = Date.now() - d.getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "baru saja";
  if (m < 60) return `${m} menit lalu`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} jam lalu`;
  return formatDate(d);
}
