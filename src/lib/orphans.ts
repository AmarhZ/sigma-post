import { readdir, stat, unlink } from "node:fs/promises";
import path from "node:path";
import { del, list } from "@vercel/blob";
import { getDb } from "@/lib/db";
import { articles, revisions } from "@/lib/schema";
import { LOCAL_DIR } from "@/lib/storage";
import { usedFileNames } from "@/lib/body-images";

/** Berkas foto yang lebih muda dari ini tidak disentuh: redaktur mungkin sudah mengunggah tetapi belum menyimpan. */
export const DEFAULT_GRACE_MINUTES = 24 * 60;
/** Batas hapus per jalan supaya fungsi tidak kehabisan waktu. Sisanya dibersihkan pada jalan berikutnya. */
const MAX_DELETE = 300;

export type StoredFile = { name: string; ref: string; uploadedAt: Date };

/** Nama berkas dari alamat (Blob atau /uploads), tanpa query. Nama memuat akhiran acak sehingga unik. */
export function fileName(url: string): string {
  const clean = url.split(/[?#]/)[0];
  return clean.slice(clean.lastIndexOf("/") + 1);
}

/**
 * Memilih berkas yang boleh dihapus: tidak dipakai artikel mana pun dan sudah lewat masa tenggang.
 * Fungsi murni supaya mudah diuji.
 */
export function pickOrphans(files: StoredFile[], referencedUrls: string[], now: Date, graceMinutes: number, extraNames: string[] = []): StoredFile[] {
  const used = new Set([...referencedUrls.filter(Boolean).map(fileName), ...extraNames]);
  const cutoff = now.getTime() - graceMinutes * 60_000;
  return files.filter((f) => !used.has(f.name) && f.uploadedAt.getTime() <= cutoff);
}

/** Foto utama (besar dan kecil) dan foto di dalam isi berita, dari semua berita berstatus apa pun dan semua revisinya. */
async function referenced(): Promise<{ urls: string[]; names: string[] }> {
  const db = await getDb();
  const rows = await db.select({ a: articles.imageUrl, b: articles.imageThumbUrl, body: articles.body }).from(articles);
  // Riwayat revisi juga dihitung: memulihkan revisi lama tidak boleh menghasilkan foto yang sudah hilang.
  const revs = await db.select({ body: revisions.body }).from(revisions);
  return { urls: rows.flatMap((r) => [r.a, r.b]), names: [...rows, ...revs].flatMap((r) => usedFileNames(r.body)) };
}

async function listBlob(): Promise<StoredFile[]> {
  const out: StoredFile[] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: "foto/", cursor, limit: 1000 });
    for (const b of page.blobs) out.push({ name: fileName(b.pathname), ref: b.url, uploadedAt: new Date(b.uploadedAt) });
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  return out;
}

async function listLocal(): Promise<StoredFile[]> {
  let names: string[] = [];
  try {
    names = await readdir(LOCAL_DIR);
  } catch {
    return [];
  }
  const out: StoredFile[] = [];
  for (const n of names) {
    if (!n.endsWith(".webp")) continue;
    const p = path.join(LOCAL_DIR, n);
    out.push({ name: n, ref: p, uploadedAt: (await stat(p)).mtime });
  }
  return out;
}

export function graceFromEnv(): number {
  const raw = process.env.ORPHAN_GRACE_MINUTES;
  const n = raw === undefined || raw === "" ? NaN : Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : DEFAULT_GRACE_MINUTES;
}

export type SweepResult = { checked: number; deleted: number; remaining: number };

/**
 * Menghapus foto yatim: terunggah tetapi tidak dipakai artikel mana pun (unggahan yang tidak jadi disimpan,
 * atau foto lama yang sudah diganti). Bila membaca database gagal, tidak ada yang dihapus.
 */
export async function sweepOrphans(now = new Date(), graceMinutes = graceFromEnv()): Promise<SweepResult> {
  const useBlob = !!process.env.BLOB_READ_WRITE_TOKEN;
  const refs = await referenced(); // dibaca lebih dulu: gagal di sini berarti berhenti sebelum menghapus
  const files = useBlob ? await listBlob() : await listLocal();
  const orphans = pickOrphans(files, refs.urls, now, graceMinutes, refs.names);
  const batch = orphans.slice(0, MAX_DELETE);
  if (batch.length) {
    if (useBlob) {
      for (let i = 0; i < batch.length; i += 100) await del(batch.slice(i, i + 100).map((f) => f.ref));
    } else {
      await Promise.all(batch.map((f) => unlink(f.ref).catch(() => {})));
    }
  }
  return { checked: files.length, deleted: batch.length, remaining: orphans.length - batch.length };
}
