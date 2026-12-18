import { getUser, needsTwoFactorSetup } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { can } from "@/lib/permissions";
import { articlesCsvRows, collectBackup } from "@/lib/backup-store";
import { backupFileName, toCsv } from "@/lib/backup";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const COLUMNS = [
  { key: "id", label: "No" },
  { key: "title", label: "Judul" },
  { key: "status", label: "Status" },
  { key: "kind", label: "Jenis" },
  { key: "category", label: "Kategori" },
  { key: "author", label: "Penulis" },
  { key: "series", label: "Liputan khusus" },
  { key: "publishedAt", label: "Terbit" },
  { key: "updatedAt", label: "Diubah" },
  { key: "views", label: "Tayang" },
  { key: "path", label: "Alamat" },
];

/** Unduhan cadangan (?format=json, bawaan; &revisi=1 menyertakan riwayat revisi) atau daftar berita (?format=csv). Hanya Redaktur. */
export async function GET(req: Request) {
  const user = await getUser();
  if (!user) return new Response("Sesi berakhir. Masuk lagi.", { status: 401, headers: { "cache-control": "no-store" } });
  if (!can(user.role, "backup") || needsTwoFactorSetup(user)) return new Response("Peran Anda tidak boleh mengunduh cadangan.", { status: 403, headers: { "cache-control": "no-store" } });

  const url = new URL(req.url);
  const csv = url.searchParams.get("format") === "csv";
  const withRevisions = url.searchParams.get("revisi") === "1";
  const now = new Date();
  const common = { "cache-control": "no-store", "x-content-type-options": "nosniff" };

  if (csv) {
    const res = await articlesCsvRows();
    const rows = (Array.isArray(res) ? res : (res as { rows: unknown[] }).rows) as Record<string, unknown>[];
    await audit(user, "sistem", "cadangan-diunduh", undefined, `Daftar berita CSV, ${rows.length} baris`);
    return new Response(toCsv(COLUMNS, rows), {
      headers: { ...common, "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="${backupFileName(now, "csv")}"` },
    });
  }

  const backup = await collectBackup(withRevisions);
  await audit(user, "sistem", "cadangan-diunduh", undefined, `JSON, ${backup.counts.articles} berita${withRevisions ? ", dengan revisi" : ""}`);
  return new Response(JSON.stringify(backup), {
    headers: { ...common, "content-type": "application/json; charset=utf-8", "content-disposition": `attachment; filename="${backupFileName(now, "json")}"` },
  });
}
