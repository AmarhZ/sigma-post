import { and, desc, eq, gt, lt, or, isNull, sql } from "drizzle-orm";
import { getDb } from "./db";
import { errorLog, systemState } from "./schema";
import { fingerprint, sanitizeMessage, sanitizePath, sanitizeStack, validWebhook } from "./errors";
import { SITE } from "./site";

/** Kelompok baru dalam 24 jam yang dibolehkan. Mencegah pihak luar memenuhi tabel dengan pesan karangan. */
const MAX_NEW_GROUPS_PER_DAY = 300;
const ALERT_EVERY_HOURS = 24;
const KEEP_DAYS = 30;

export type ErrorInput = { source: "server" | "browser"; message: unknown; stack?: unknown; path?: unknown };

/** Mengirim ringkasan ke webhook (Slack, Discord, atau lainnya) bila ALERT_WEBHOOK_URL diisi. Tidak pernah melempar galat. */
async function alert(text: string): Promise<void> {
  const url = process.env.ALERT_WEBHOOK_URL;
  if (!validWebhook(url)) return;
  try {
    // "text" dibaca Slack, "content" dibaca Discord; penerima lain mengabaikan yang tidak dikenal.
    await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, content: text }), signal: AbortSignal.timeout(3000) });
  } catch (e) {
    console.error("Webhook peringatan gagal", e instanceof Error ? e.message : e);
  }
}

/**
 * Mencatat satu galat ke kelompoknya (menambah hitungan) atau membuat kelompok baru.
 * Kelompok yang sudah ditandai selesai dibuka lagi bila galatnya muncul kembali.
 * Peringatan webhook paling banyak sekali per kelompok per 24 jam. Tidak pernah melempar galat.
 */
export async function recordError(input: ErrorInput): Promise<void> {
  try {
    const message = sanitizeMessage(input.message);
    const stack = sanitizeStack(input.stack);
    const path = sanitizePath(input.path);
    const fp = fingerprint(input.source, message, stack);
    const db = await getDb();
    const now = new Date();

    let rows = await db
      .update(errorLog)
      .set({ count: sql`${errorLog.count} + 1`, lastAt: now, status: "baru", path })
      .where(eq(errorLog.fingerprint, fp))
      .returning({ id: errorLog.id });

    if (rows.length === 0) {
      const [{ n }] = await db
        .select({ n: sql<number>`count(*)::int` })
        .from(errorLog)
        .where(gt(errorLog.firstAt, new Date(now.getTime() - 86_400_000)));
      if (n >= MAX_NEW_GROUPS_PER_DAY) return;
      rows = await db
        .insert(errorLog)
        .values({ fingerprint: fp, source: input.source, message, stack, path })
        .onConflictDoUpdate({ target: errorLog.fingerprint, set: { count: sql`${errorLog.count} + 1`, lastAt: now, status: "baru" } })
        .returning({ id: errorLog.id });
    }

    // Satu peringatan per kelompok per 24 jam; pembaruan bersyarat ini atomik sehingga dua permintaan serentak tidak mengirim dobel.
    const due = new Date(now.getTime() - ALERT_EVERY_HOURS * 3_600_000);
    const claimed = await db
      .update(errorLog)
      .set({ alertedAt: now })
      .where(and(eq(errorLog.id, rows[0].id), or(isNull(errorLog.alertedAt), lt(errorLog.alertedAt, due))))
      .returning({ id: errorLog.id });
    if (claimed.length) {
      await alert(`[Sigma Post] Galat ${input.source === "server" ? "di server" : "di browser pembaca"}: ${message} (halaman ${path}). Lihat ${SITE}/admin/status`);
    }
  } catch (e) {
    // Pencatat galat tidak boleh menimbulkan galat baru.
    console.error("Gagal mencatat galat", e instanceof Error ? e.message : e);
  }
}

export async function listErrors(status: "baru" | "selesai", limit = 50) {
  const db = await getDb();
  return db.select().from(errorLog).where(eq(errorLog.status, status)).orderBy(desc(errorLog.lastAt)).limit(limit);
}

export async function errorCounts(): Promise<{ baru: number; selesai: number; baru24: number }> {
  const db = await getDb();
  const day = new Date(Date.now() - 86_400_000);
  const [r] = await db
    .select({
      baru: sql<number>`count(*) filter (where ${errorLog.status} = 'baru')::int`,
      selesai: sql<number>`count(*) filter (where ${errorLog.status} = 'selesai')::int`,
      baru24: sql<number>`count(*) filter (where ${errorLog.status} = 'baru' and ${errorLog.lastAt} > ${day})::int`,
    })
    .from(errorLog);
  return { baru: r?.baru ?? 0, selesai: r?.selesai ?? 0, baru24: r?.baru24 ?? 0 };
}

/** Jumlah kelompok galat baru dalam 24 jam, untuk lencana di menu. Gagal berarti 0. */
export async function recentErrorBadge(): Promise<number> {
  try {
    return (await errorCounts()).baru24;
  } catch {
    return 0;
  }
}

export async function resolveError(id: number): Promise<boolean> {
  const db = await getDb();
  const r = await db.update(errorLog).set({ status: "selesai" }).where(and(eq(errorLog.id, id), eq(errorLog.status, "baru"))).returning({ id: errorLog.id });
  return r.length > 0;
}

export async function clearResolved(): Promise<number> {
  const db = await getDb();
  const r = await db.delete(errorLog).where(eq(errorLog.status, "selesai")).returning({ id: errorLog.id });
  return r.length;
}

/** Galat yang terakhir muncul lebih dari 30 hari lalu dihapus, selesai atau belum. */
export async function purgeOldErrors(now = new Date()): Promise<number> {
  const db = await getDb();
  const r = await db.delete(errorLog).where(lt(errorLog.lastAt, new Date(now.getTime() - KEEP_DAYS * 86_400_000))).returning({ id: errorLog.id });
  return r.length;
}

export async function setState(key: string, value: string): Promise<void> {
  const db = await getDb();
  await db.insert(systemState).values({ key, value }).onConflictDoUpdate({ target: systemState.key, set: { value, updatedAt: new Date() } });
}

export async function getState(key: string): Promise<{ value: string; updatedAt: Date } | null> {
  const db = await getDb();
  const [r] = await db.select({ value: systemState.value, updatedAt: systemState.updatedAt }).from(systemState).where(eq(systemState.key, key)).limit(1);
  return r ?? null;
}
