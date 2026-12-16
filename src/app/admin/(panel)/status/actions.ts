"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { clearResolved, resolveError } from "@/lib/error-store";

export async function markErrorDone(form: FormData) {
  const user = await requirePermission("status");
  const id = Number(form.get("id"));
  if (!Number.isInteger(id) || id <= 0 || !(await resolveError(id))) redirect("/admin/status?err=galat-tidak-ada");
  await audit(user, "sistem", "galat-selesai", undefined, `Galat #${id}`);
  revalidatePath("/admin/status");
  redirect("/admin/status?ok=galat-selesai");
}

export async function clearDoneErrors() {
  const user = await requirePermission("status");
  const n = await clearResolved();
  await audit(user, "sistem", "galat-dibersihkan", undefined, `${n} kelompok`);
  revalidatePath("/admin/status");
  redirect("/admin/status?status=selesai&ok=galat-dibersihkan");
}
