import { and, eq, gt, lt, sql } from "drizzle-orm";
import { headers } from "next/headers";
import { getDb } from "./db";
import { loginAttempts } from "./schema";

const WINDOW_MS = 15 * 60 * 1000;
const LIMITS = { akun: 5, ip: 20 } as const;

export async function clientIp(): Promise<string> {
  const h = await headers();
  const fwd = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return fwd || h.get("x-real-ip") || "tak-dikenal";
}

async function count(key: string): Promise<number> {
  const db = await getDb();
  const since = new Date(Date.now() - WINDOW_MS);
  const [r] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(loginAttempts)
    .where(and(eq(loginAttempts.key, key), gt(loginAttempts.at, since)));
  return r?.n ?? 0;
}

export type Keys = { account: string; ip: string };

/** True bila salah satu kunci sudah melewati batas dalam 15 menit terakhir. */
export async function isBlocked(k: Keys): Promise<boolean> {
  const [a, i] = await Promise.all([count(k.account), count(k.ip)]);
  return a >= LIMITS.akun || i >= LIMITS.ip;
}

export async function recordFailure(k: Keys): Promise<void> {
  const db = await getDb();
  await db.insert(loginAttempts).values([{ key: k.account }, { key: k.ip }]);
  // Rapikan data lama supaya tabel tidak membengkak.
  await db.delete(loginAttempts).where(lt(loginAttempts.at, new Date(Date.now() - 24 * 3600 * 1000)));
}

export async function clearAccount(account: string): Promise<void> {
  const db = await getDb();
  await db.delete(loginAttempts).where(eq(loginAttempts.key, account));
}

export const BLOCKED_MESSAGE = "Terlalu banyak percobaan gagal. Tunggu 15 menit, lalu coba lagi.";

/**
 * Batas untuk formulir publik (laporan kesalahan): setiap kiriman dihitung, bukan hanya yang gagal.
 * Mengembalikan true bila kunci mana pun sudah penuh; bila belum, mencatat kiriman ini.
 */
export async function publicLimited(keys: { key: string; max: number }[]): Promise<boolean> {
  const counts = await Promise.all(keys.map((k) => count(k.key)));
  if (keys.some((k, i) => counts[i] >= k.max)) return true;
  const db = await getDb();
  await db.insert(loginAttempts).values(keys.map((k) => ({ key: k.key })));
  return false;
}
