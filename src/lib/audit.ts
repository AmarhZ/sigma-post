import { getDb } from "./db";
import { auditLog } from "./schema";

export type AuditCategory = "artikel" | "akun" | "pengguna" | "beranda" | "sistem";

export const AUDIT_CATEGORIES: { id: AuditCategory; label: string }[] = [
  { id: "artikel", label: "Berita" },
  { id: "akun", label: "Akun dan keamanan" },
  { id: "pengguna", label: "Pengguna" },
  { id: "beranda", label: "Beranda" },
  { id: "sistem", label: "Sistem" },
];

/**
 * Mencatat satu kejadian di log audit. Dicatat sesudah aksinya berhasil, dan kegagalan mencatat tidak boleh
 * menggagalkan aksinya (hanya ditulis ke log server). Jangan masukkan rahasia atau isi berita ke `detail`.
 */
export async function audit(
  user: { id: number; name: string } | null,
  category: AuditCategory,
  action: string,
  target?: { type: string; id: number | null },
  detail = "",
): Promise<void> {
  try {
    const db = await getDb();
    await db.insert(auditLog).values({
      userId: user?.id ?? null,
      userName: user?.name ?? "Sistem",
      category,
      action,
      targetType: target?.type ?? "",
      targetId: target?.id ?? null,
      detail: detail.slice(0, 300),
    });
  } catch (e) {
    console.error("Gagal mencatat log audit", e);
  }
}
