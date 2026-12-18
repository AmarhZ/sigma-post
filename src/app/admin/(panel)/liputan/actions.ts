"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { validateSeries } from "@/lib/series";
import { createSeries, deleteSeries, updateSeries } from "@/lib/series-store";

const go = (kind: "ok" | "err", code: string): never => redirect(`/admin/liputan?${kind}=${code}`);
const field = (f: FormData, k: string) => (typeof f.get(k) === "string" ? (f.get(k) as string) : "");

export async function makeSeries(form: FormData) {
  const user = await requirePermission("series");
  const v = validateSeries({ title: field(form, "title"), description: field(form, "description") });
  if (!v.ok) go("err", v.error);
  else {
    const id = await createSeries(v.value);
    await audit(user, "artikel", "liputan-dibuat", { type: "liputan", id }, v.value.title);
    revalidatePath("/admin/liputan");
  }
  go("ok", "liputan-dibuat");
}

export async function editSeries(form: FormData) {
  const user = await requirePermission("series");
  const id = Number(field(form, "id"));
  const v = validateSeries({ title: field(form, "title"), description: field(form, "description") });
  if (!Number.isInteger(id) || id <= 0) go("err", "liputan-tidak-ada");
  if (!v.ok) go("err", v.error);
  else if (!(await updateSeries(id, v.value))) go("err", "liputan-tidak-ada");
  else await audit(user, "artikel", "liputan-diubah", { type: "liputan", id }, v.value.title);
  revalidatePath("/admin/liputan");
  go("ok", "liputan-diubah");
}

export async function removeSeries(form: FormData) {
  const user = await requirePermission("series");
  const id = Number(field(form, "id"));
  if (!Number.isInteger(id) || id <= 0) go("err", "liputan-tidak-ada");
  const gone = await deleteSeries(id);
  if (!gone) go("err", "liputan-tidak-ada");
  else await audit(user, "artikel", "liputan-dihapus", { type: "liputan", id }, `${gone.title} (${gone.articles} berita dilepas)`);
  revalidatePath("/admin/liputan");
  go("ok", "liputan-dihapus");
}
