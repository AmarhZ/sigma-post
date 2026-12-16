/** Ukuran huruf menyesuaikan panjang judul supaya muat tanpa terpotong. */
export function titleSize(len: number): number {
  if (len <= 50) return 76;
  if (len <= 90) return 62;
  if (len <= 130) return 52;
  return 44;
}

export function clip(s: string, max: number): string {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length <= max ? t : `${t.slice(0, max - 1).trimEnd()}…`;
}
