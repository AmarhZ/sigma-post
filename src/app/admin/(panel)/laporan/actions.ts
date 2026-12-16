"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { handleReport } from "@/lib/report-store";

/** Menandai satu laporan: "selesai" (sudah ditindaklanjuti) atau "ditolak". Hanya laporan yang masih baru yang bisa ditandai. */
export async function setReportStatus(form: FormData) {
  const user = await requirePermission("reports");
  const id = Number(form.get("id"));
  const to = form.get("to") === "ditolak" ? "ditolak" : form.get("to") === "selesai" ? "selesai" : null;
  if (!Number.isInteger(id) || id <= 0 || !to) redirect("/admin/laporan?err=laporan-tidak-ada");
  const done = await handleReport(id, to, user.id);
  if (!done) redirect("/admin/laporan?err=laporan-tidak-ada");
  await audit(user, "artikel", to === "selesai" ? "laporan-selesai" : "laporan-ditolak", { type: "artikel", id: done.articleId }, `Laporan #${id}`);
  revalidatePath("/admin/laporan");
  redirect(`/admin/laporan?ok=laporan-${to}`);
}
