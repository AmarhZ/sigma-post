import type { Metadata } from "next";
import Link from "next/link";
import { sql } from "drizzle-orm";
import { requirePermission } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { errorCounts, getState, listErrors } from "@/lib/error-store";
import { validWebhook } from "@/lib/errors";
import { storageReady } from "@/lib/storage";
import { SITE } from "@/lib/site";
import { formatDateTime } from "@/lib/format";
import { flash } from "@/lib/messages";
import { Flash } from "@/components/Flash";
import { clearDoneErrors, markErrorDone } from "./actions";

export const metadata: Metadata = { title: "Status sistem" };
export const dynamic = "force-dynamic";

type Check = { label: string; ok: boolean; note: string };
type SP = { status?: string; ok?: string; err?: string };

async function checks(): Promise<Check[]> {
  const out: Check[] = [];
  try {
    const db = await getDb();
    const t = Date.now();
    await db.execute(sql`select 1`);
    const ms = Date.now() - t;
    out.push({ label: "Database", ok: ms < 800, note: ms < 800 ? `Terhubung, ${ms} ms.` : `Terhubung tetapi lambat, ${ms} ms.` });
  } catch {
    out.push({ label: "Database", ok: false, note: "Tidak terjangkau." });
  }
  out.push({
    label: "Penyimpanan foto",
    ok: storageReady(),
    note: process.env.BLOB_READ_WRITE_TOKEN ? "Vercel Blob." : storageReady() ? "Penyimpanan lokal (bukan untuk produksi)." : "Belum diatur: unggah foto akan ditolak.",
  });
  let cron: Check;
  try {
    const s = await getState("cron_last_run");
    const hours = s ? (Date.now() - new Date(s.value).getTime()) / 3_600_000 : null;
    cron = s && hours !== null && hours < 36
      ? { label: "Tugas terjadwal", ok: true, note: `Terakhir berjalan ${formatDateTime(new Date(s.value))}.` }
      : { label: "Tugas terjadwal", ok: false, note: s ? `Terakhir berjalan ${formatDateTime(new Date(s.value))}, lebih dari 36 jam lalu.` : "Belum pernah berjalan. Penerbitan terjadwal dan pembersihan bergantung padanya." };
  } catch {
    cron = { label: "Tugas terjadwal", ok: false, note: "Tidak bisa dibaca." };
  }
  out.push(cron);
  const prod = process.env.NODE_ENV === "production";
  const siteOk = !prod || !/localhost|127\.0\.0\.1/.test(SITE);
  out.push({ label: "Alamat situs", ok: siteOk, note: siteOk ? SITE : "NEXT_PUBLIC_SITE_URL belum diisi: tautan, sitemap, dan kartu bagikan salah." });
  const secret = (process.env.AUTH_SECRET ?? "").length >= 32;
  out.push({ label: "Kunci sesi", ok: secret, note: secret ? "Cukup panjang." : "AUTH_SECRET kurang dari 32 karakter." });
  out.push({ label: "Kunci cron", ok: !!process.env.CRON_SECRET, note: process.env.CRON_SECRET ? "Diatur." : "CRON_SECRET belum diatur." });
  const hook = validWebhook(process.env.ALERT_WEBHOOK_URL);
  out.push({ label: "Peringatan galat", ok: hook, note: hook ? "Webhook diatur." : "ALERT_WEBHOOK_URL belum diatur: galat hanya terlihat di halaman ini." });
  return out;
}

export default async function Status({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePermission("status");
  const sp = await searchParams;
  const tab = sp.status === "selesai" ? "selesai" : "baru";
  const [list, rows, tally] = await Promise.all([checks(), listErrors(tab), errorCounts()]);
  const sha = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7);

  return (
    <>
      <h1>Status sistem</h1>
      <p className="lede">Kesehatan layanan dan galat yang tertangkap di server dan di browser pembaca. Hanya redaktur yang melihat halaman ini.</p>
      <Flash f={flash(sp)} />

      <h2>Pemeriksaan</h2>
      <ul className="checks">
        {list.map((c) => (
          <li key={c.label}>
            <span className={c.ok ? "chk ok" : "chk bad"}>{c.ok ? "Baik" : "Perlu dicek"}</span>
            <strong>{c.label}</strong>
            <span className="meta">{c.note}</span>
          </li>
        ))}
      </ul>
      <p className="meta">
        Versi: {sha ?? "tidak diketahui"} | Lingkungan: {process.env.VERCEL_ENV ?? process.env.NODE_ENV} | Node {process.version}
      </p>

      <h2>Galat</h2>
      <nav className="audit-filter" aria-label="Saring galat">
        <Link href="/admin/status" aria-current={tab === "baru" ? "true" : undefined}>Baru ({tally.baru})</Link>
        <Link href="/admin/status?status=selesai" aria-current={tab === "selesai" ? "true" : undefined}>Selesai ({tally.selesai})</Link>
      </nav>
      {rows.length === 0 ? (
        <p className="hint">{tab === "baru" ? "Tidak ada galat baru." : "Belum ada galat yang ditandai selesai."}</p>
      ) : (
        <ul className="reports">
          {rows.map((r) => (
            <li key={r.id}>
              <div className="report-head">
                <strong>{r.source === "server" ? "Server" : "Browser"}</strong>
                <span className="meta">{r.count}x, terakhir {formatDateTime(r.lastAt)}</span>
              </div>
              <p className="report-msg">{r.message}</p>
              <p className="meta">Halaman: <code>{r.path}</code> | Pertama terlihat {formatDateTime(r.firstAt)}</p>
              {r.stack && (
                <details>
                  <summary>Jejak panggilan</summary>
                  <pre className="stack">{r.stack}</pre>
                </details>
              )}
              {r.status === "baru" && (
                <form action={markErrorDone} className="report-actions">
                  <input type="hidden" name="id" value={r.id} />
                  <button className="btn secondary small" type="submit">Tandai selesai</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
      {tab === "selesai" && tally.selesai > 0 && (
        <form action={clearDoneErrors}><button className="btn secondary small" type="submit">Hapus yang selesai</button></form>
      )}
      <p className="meta">Galat yang tidak muncul lagi dihapus otomatis setelah 30 hari. Galat yang sudah selesai dibuka kembali bila muncul lagi.</p>

      <h2>Pemantauan ketersediaan</h2>
      <p className="lede">
        Daftarkan <code>{SITE}/api/health</code> di layanan uptime pilihan Anda. Alamat itu menjawab 200 <code>{`{"ok":true}`}</code> saat situs dan database hidup, dan 503 <code>{`{"ok":false}`}</code> saat database tidak terjangkau.
      </p>
    </>
  );
}
