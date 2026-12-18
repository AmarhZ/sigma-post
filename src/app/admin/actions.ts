"use server";

import bcrypt from "bcryptjs";
import { and, desc, eq, inArray, isNull, lt, ne, or } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { clearPending, createPending, createSession, destroySession, getUser, readPending, requirePermission, requireUser } from "@/lib/auth";
import { BLOCKED_MESSAGE, clearAccount, clientIp, isBlocked, recordFailure } from "@/lib/ratelimit";
import { decryptSecret, normalizeRecovery, verifyTotp } from "@/lib/totp";
import { getDb } from "@/lib/db";
import { articles, homepage, notes, notifications, revisions, users } from "@/lib/schema";
import { audit } from "@/lib/audit";
import { parseTags } from "@/lib/tags";
import { syncTags } from "@/lib/tag-store";
import { seriesId as existingSeries } from "@/lib/series-store";
import { can, canEditArticle, ROLES } from "@/lib/permissions";
import { fromLocalInput, slugify } from "@/lib/format";
import { publishChecklist } from "@/lib/content";

const LOCK_MS = 5 * 60 * 1000;
const str = (f: FormData, k: string, max = 20000) => String(f.get(k) ?? "").slice(0, max);

// Hash sungguhan untuk menyamakan waktu respons saat email tidak ditemukan.
const DUMMY_HASH = bcrypt.hashSync("tidak-dipakai", 10);

type LoginState = { error: string } | null;

export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = str(form, "email", 200).trim().toLowerCase();
  const password = str(form, "password", 200);
  const keys = { account: `akun:${email}`, ip: `ip:${await clientIp()}` };
  if (await isBlocked(keys)) return { error: BLOCKED_MESSAGE };

  const db = await getDb();
  const [u] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  const ok = await bcrypt.compare(password, u?.passwordHash ?? DUMMY_HASH);
  if (!u || !u.active || !ok) {
    await recordFailure(keys);
    return { error: "Email atau kata sandi salah, atau akun dinonaktifkan." };
  }
  if (u.totpEnabled && u.totpSecret) {
    await createPending(u.id);
    redirect("/admin/masuk?langkah=kode");
  }
  await clearAccount(keys.account);
  await createSession(u);
  await audit(u, "akun", "masuk");
  redirect("/admin");
}

export async function verifyTwoFactor(_prev: LoginState, form: FormData): Promise<LoginState> {
  const userId = await readPending();
  if (!userId) redirect("/admin/masuk");
  const keys = { account: `2fa:${userId}`, ip: `ip:${await clientIp()}` };
  if (await isBlocked(keys)) return { error: BLOCKED_MESSAGE };

  const db = await getDb();
  const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!u || !u.active || !u.totpEnabled || !u.totpSecret) redirect("/admin/masuk");

  const input = str(form, "kode", 40).trim();
  let accepted = false;
  let viaRecovery = false;
  const step = verifyTotp(decryptSecret(u.totpSecret), input);
  if (step !== null && step > u.totpLastStep) {
    // Langkah yang sama tidak boleh dipakai dua kali.
    await db.update(users).set({ totpLastStep: step }).where(eq(users.id, u.id));
    accepted = true;
  } else if (step === null) {
    const wanted = normalizeRecovery(input);
    if (wanted.length === 10) {
      for (const hash of u.recoveryCodes) {
        if (await bcrypt.compare(wanted, hash)) {
          await db.update(users).set({ recoveryCodes: u.recoveryCodes.filter((h) => h !== hash) }).where(eq(users.id, u.id));
          accepted = true;
          viaRecovery = true;
          break;
        }
      }
    }
  }
  if (!accepted) {
    await recordFailure(keys);
    return { error: "Kode salah atau sudah dipakai. Masukkan kode 6 digit terbaru, atau satu kode pemulihan." };
  }
  await clearAccount(keys.account);
  await createSession(u);
  await audit(u, "akun", viaRecovery ? "masuk-kode-pemulihan" : "masuk", undefined, "dengan verifikasi dua langkah");
  redirect("/admin");
}

export async function cancelTwoFactor() {
  await clearPending();
  redirect("/admin/masuk");
}

export async function logout() {
  const u = await getUser();
  if (u) await audit(u, "akun", "keluar");
  await destroySession();
  redirect("/admin/masuk");
}

async function notify(userIds: number[], text: string, href: string) {
  if (!userIds.length) return;
  const db = await getDb();
  await db.insert(notifications).values(userIds.map((userId) => ({ userId, text, href })));
}

async function uniqueSlug(base: string, exceptId: number): Promise<string> {
  const db = await getDb();
  let slug = base;
  for (let n = 2; n < 50; n++) {
    const [hit] = await db
      .select({ id: articles.id })
      .from(articles)
      .where(and(eq(articles.slug, slug), ne(articles.id, exceptId)))
      .limit(1);
    if (!hit) return slug;
    slug = `${base}-${n}`;
  }
  return `${base}-${Date.now()}`;
}

export async function createArticle() {
  const user = await requirePermission("write");
  const db = await getDb();
  const [a] = await db
    .insert(articles)
    .values({ slug: `baru-${Date.now().toString(36)}`, authorId: user.id, status: "draf" })
    .returning({ id: articles.id });
  await audit(user, "artikel", "dibuat", { type: "artikel", id: a.id });
  redirect(`/admin/berita/${a.id}`);
}

function back(id: number, kind: "ok" | "err", code: string): never {
  redirect(`/admin/berita/${id}?${kind}=${encodeURIComponent(code)}`);
}

export async function saveArticle(id: number, form: FormData) {
  const user = await requireUser();
  const db = await getDb();
  const [a] = await db.select().from(articles).where(eq(articles.id, id)).limit(1);
  if (!a) redirect("/admin");
  if (!canEditArticle(user.role, user.id, a.authorId)) back(id, "err", "akses");

  const locked = a.lockedBy && a.lockedBy !== user.id && a.lockedAt && Date.now() - a.lockedAt.getTime() < LOCK_MS;
  if (locked) back(id, "err", "terkunci");

  const intent = str(form, "intent", 20);
  const live = a.status === "terbit" || a.status === "terjadwal";
  if (live && !can(user.role, "publish")) back(id, "err", "sudah-terbit");

  const title = str(form, "title", 200).trim();
  const summary = str(form, "summary", 400).trim();
  const body = str(form, "body");
  const categoryId = Number(str(form, "categoryId", 10)) || null;
  // Liputan harus ada; id sembarang dari formulir dibuang diam-diam menjadi "tanpa liputan".
  const wantedSeries = Number(str(form, "seriesId", 10)) || 0;
  const seriesId = wantedSeries > 0 ? await existingSeries(wantedSeries) : null;
  const imageUrl = str(form, "imageUrl", 500).trim();
  let imageThumbUrl = str(form, "imageThumbUrl", 500).trim();
  let imageWidth = Number(str(form, "imageWidth", 6)) || 0;
  let imageHeight = Number(str(form, "imageHeight", 6)) || 0;
  const safeUrl = (u: string) => /^https?:\/\//i.test(u) || /^\/uploads\/[a-z0-9-]+\.webp$/.test(u);
  if (imageUrl && !safeUrl(imageUrl)) back(id, "err", "url-foto");
  if (imageThumbUrl && !safeUrl(imageThumbUrl)) imageThumbUrl = "";
  if (!imageUrl || imageWidth < 0 || imageWidth > 10000 || imageHeight < 0 || imageHeight > 10000) {
    imageWidth = 0;
    imageHeight = 0;
  }
  if (!imageUrl) imageThumbUrl = "";
  const kind = str(form, "kind", 10) === "opini" ? "opini" : "berita";

  const next = {
    title, summary, body, categoryId, seriesId, imageUrl, imageThumbUrl, imageWidth, imageHeight, kind,
    imageAlt: str(form, "imageAlt", 300).trim(),
    imageCaption: str(form, "imageCaption", 400).trim(),
    imageCredit: str(form, "imageCredit", 120).trim(),
    metaDescription: str(form, "metaDescription", 200).trim(),
    correctionNote: str(form, "correctionNote", 600).trim(),
  };

  let slug = a.slug;
  const slugInput = str(form, "slug", 100).trim();
  if (slugInput) slug = slugify(slugInput);
  else if (a.slug.startsWith("baru-") && title) slug = slugify(title);
  slug = await uniqueSlug(slug, id);

  const patch: Partial<typeof articles.$inferInsert> = { ...next, slug, updatedAt: new Date() };
  const correctionChanged = next.correctionNote !== a.correctionNote;
  if (correctionChanged) patch.correctionAt = next.correctionNote ? new Date() : null;
  const checklist = publishChecklist(next);
  const ready = checklist.every((c) => c.ok);
  let code = "disimpan";

  if (intent === "review") {
    if (!title) back(id, "err", "judul");
    patch.status = "review";
    code = "review";
  } else if (intent === "terbit") {
    if (!can(user.role, "publish")) back(id, "err", "akses");
    if (!ready) back(id, "err", "belum-lengkap");
    patch.status = "terbit";
    patch.scheduledAt = null;
    patch.publishedAt = a.publishedAt ?? new Date();
    code = "terbit";
  } else if (intent === "jadwal") {
    if (!can(user.role, "schedule")) back(id, "err", "akses");
    if (!ready) back(id, "err", "belum-lengkap");
    const when = fromLocalInput(str(form, "scheduledAt", 20));
    if (!when || when.getTime() <= Date.now()) back(id, "err", "waktu");
    patch.status = "terjadwal";
    patch.scheduledAt = when;
    code = "jadwal";
  } else if (intent === "draf") {
    if (!can(user.role, "publish")) back(id, "err", "akses");
    patch.status = "draf";
    patch.scheduledAt = null;
    code = "draf";
  }

  await db.update(articles).set(patch).where(eq(articles.id, id));
  await syncTags(id, parseTags(str(form, "tags", 400)));

  const [latest] = await db.select().from(revisions).where(eq(revisions.articleId, id)).orderBy(desc(revisions.id)).limit(1);
  if (!latest || latest.title !== title || latest.summary !== summary || latest.body !== body) {
    await db.insert(revisions).values({ articleId: id, userId: user.id, title, summary, body });
  }

  const label = title || "Berita tanpa judul";
  const target = { type: "artikel", id };
  const AKSI: Record<string, string> = { review: "diajukan-review", terbit: "terbit", jadwal: "dijadwalkan", draf: "dikembalikan-ke-draf" };
  if (AKSI[code]) await audit(user, "artikel", AKSI[code], target, label);
  if (correctionChanged && next.correctionNote) await audit(user, "artikel", "koreksi", target, label);
  if (code === "review") {
    const reviewers = await db.select({ id: users.id }).from(users).where(and(inArray(users.role, ["editor", "redaktur"]), eq(users.active, true)));
    await notify(reviewers.map((r) => r.id).filter((x) => x !== user.id), `${user.name} mengajukan review: ${label}`, `/admin/berita/${id}`);
  }
  if ((code === "terbit" || code === "draf") && a.authorId && a.authorId !== user.id) {
    await notify([a.authorId], code === "terbit" ? `Berita Anda terbit: ${label}` : `Berita Anda dikembalikan ke draf: ${label}`, `/admin/berita/${id}`);
  }

  revalidatePath("/", "layout");
  back(id, "ok", code);
}

export async function restoreRevision(articleId: number, revisionId: number) {
  const user = await requireUser();
  const db = await getDb();
  const [a] = await db.select().from(articles).where(eq(articles.id, articleId)).limit(1);
  if (!a || !canEditArticle(user.role, user.id, a.authorId)) back(articleId, "err", "akses");
  const locked = a.lockedBy && a.lockedBy !== user.id && a.lockedAt && Date.now() - a.lockedAt.getTime() < LOCK_MS;
  if (locked) back(articleId, "err", "terkunci");
  if ((a.status === "terbit" || a.status === "terjadwal") && !can(user.role, "publish")) back(articleId, "err", "sudah-terbit");
  const [r] = await db.select().from(revisions).where(and(eq(revisions.id, revisionId), eq(revisions.articleId, articleId))).limit(1);
  if (!r) back(articleId, "err", "revisi");
  await db.update(articles).set({ title: r.title, summary: r.summary, body: r.body, updatedAt: new Date() }).where(eq(articles.id, articleId));
  await db.insert(revisions).values({ articleId, userId: user.id, title: r.title, summary: r.summary, body: r.body });
  await audit(user, "artikel", "revisi-dipulihkan", { type: "artikel", id: articleId }, a.title);
  revalidatePath("/", "layout");
  back(articleId, "ok", "pulih");
}

export async function addNote(articleId: number, form: FormData) {
  const user = await requireUser();
  const text = str(form, "note", 1000).trim();
  if (!text) back(articleId, "err", "catatan-kosong");
  const db = await getDb();
  const [a] = await db.select({ id: articles.id }).from(articles).where(eq(articles.id, articleId)).limit(1);
  if (!a) redirect("/admin");
  await db.insert(notes).values({ articleId, userId: user.id, body: text });
  back(articleId, "ok", "catatan");
}

export async function deleteArticle(id: number, form: FormData) {
  const user = await requirePermission("delete");
  if (form.get("confirm") !== "on") back(id, "err", "akses");
  const db = await getDb();
  const [gone] = await db.select({ title: articles.title }).from(articles).where(eq(articles.id, id)).limit(1);
  await db.update(homepage).set({ featuredId: null }).where(eq(homepage.featuredId, id));
  const [cfg] = await db.select().from(homepage).where(eq(homepage.id, 1)).limit(1);
  if (cfg?.picks.includes(id)) {
    await db.update(homepage).set({ picks: cfg.picks.filter((p) => p !== id) }).where(eq(homepage.id, 1));
  }
  await db.delete(articles).where(eq(articles.id, id));
  await audit(user, "artikel", "dihapus", { type: "artikel", id }, gone?.title ?? "");
  revalidatePath("/", "layout");
  redirect("/admin?ok=dihapus");
}

/** Dipanggil dari editor saat dibuka dan setiap menit. Mengembalikan true bila kunci dipegang pengguna ini. */
export async function touchLock(id: number): Promise<boolean> {
  const user = await getUser();
  if (!user) return false;
  const db = await getDb();
  const [target] = await db.select({ authorId: articles.authorId }).from(articles).where(eq(articles.id, id)).limit(1);
  if (!target || !canEditArticle(user.role, user.id, target.authorId)) return false;
  const expired = new Date(Date.now() - LOCK_MS);
  const rows = await db
    .update(articles)
    .set({ lockedBy: user.id, lockedAt: new Date() })
    .where(and(eq(articles.id, id), or(isNull(articles.lockedBy), eq(articles.lockedBy, user.id), lt(articles.lockedAt, expired))))
    .returning({ id: articles.id });
  return rows.length > 0;
}

export async function takeOver(id: number) {
  const user = await requirePermission("takeover");
  const db = await getDb();
  const [a] = await db.select().from(articles).where(eq(articles.id, id)).limit(1);
  if (!a) redirect("/admin");
  const prev = a.lockedBy;
  await db.update(articles).set({ lockedBy: user.id, lockedAt: new Date() }).where(eq(articles.id, id));
  if (prev && prev !== user.id) {
    await notify([prev], `${user.name} mengambil alih berita: ${a.title || "tanpa judul"}`, `/admin/berita/${id}`);
  }
  await audit(user, "artikel", "diambil-alih", { type: "artikel", id }, a.title);
  back(id, "ok", "diambil");
}

export async function scheduleArticle(form: FormData) {
  const user = await requirePermission("schedule");
  const id = Number(str(form, "articleId", 10));
  const when = fromLocalInput(str(form, "scheduledAt", 20));
  const day = str(form, "hari", 10);
  const month = str(form, "bulan", 7);
  const target = `/admin/jadwal?bulan=${encodeURIComponent(month)}&hari=${encodeURIComponent(day)}`;
  if (!Number.isInteger(id) || !when || when.getTime() <= Date.now()) redirect(`${target}&err=waktu`);
  const db = await getDb();
  const [a] = await db.select().from(articles).where(eq(articles.id, id)).limit(1);
  if (!a || !["draf", "review"].includes(a.status)) redirect(`${target}&err=status`);
  const ready = publishChecklist(a).every((c) => c.ok);
  if (!ready) redirect(`${target}&err=belum-lengkap`);
  await db.update(articles).set({ status: "terjadwal", scheduledAt: when, updatedAt: new Date() }).where(eq(articles.id, id));
  await audit(user, "artikel", "dijadwalkan", { type: "artikel", id }, a.title);
  revalidatePath("/", "layout");
  redirect(`${target}&ok=jadwal`);
}

export async function cancelSchedule(form: FormData) {
  const user = await requirePermission("schedule");
  const id = Number(str(form, "articleId", 10));
  const db = await getDb();
  const back2 = await db
    .update(articles)
    .set({ status: "draf", scheduledAt: null, updatedAt: new Date() })
    .where(and(eq(articles.id, id), eq(articles.status, "terjadwal")))
    .returning({ title: articles.title });
  if (back2[0]) await audit(user, "artikel", "jadwal-dibatalkan", { type: "artikel", id }, back2[0].title);
  revalidatePath("/", "layout");
  redirect(`/admin/jadwal?bulan=${encodeURIComponent(str(form, "bulan", 7))}&hari=${encodeURIComponent(str(form, "hari", 10))}&ok=batal`);
}

export async function saveHomepage(form: FormData) {
  const user = await requirePermission("homepage");
  const db = await getDb();
  const featured = Number(str(form, "featuredId", 10)) || null;
  const picks = form.getAll("pick").map((v) => Number(v)).filter((n) => Number.isInteger(n) && n > 0);
  if (picks.length !== 4 || new Set(picks).size !== 4) redirect("/admin/beranda?err=pilihan");
  const published = await db.select({ id: articles.id }).from(articles).where(and(eq(articles.status, "terbit"), inArray(articles.id, [...picks, ...(featured ? [featured] : [])])));
  const okIds = new Set(published.map((p) => p.id));
  if (picks.some((p) => !okIds.has(p)) || (featured && !okIds.has(featured))) redirect("/admin/beranda?err=belum-terbit");
  const tickerText = str(form, "tickerText", 120).trim();
  await db
    .insert(homepage)
    .values({ id: 1, featuredId: featured, tickerOn: form.get("tickerOn") === "on", tickerText, picks })
    .onConflictDoUpdate({ target: homepage.id, set: { featuredId: featured, tickerOn: form.get("tickerOn") === "on", tickerText, picks } });
  await audit(user, "beranda", "diubah", { type: "beranda", id: null }, `Berita utama dan ${picks.length} pilihan redaksi`);
  revalidatePath("/", "layout");
  redirect("/admin/beranda?ok=disimpan");
}

export async function createUser(form: FormData) {
  const me = await requirePermission("users");
  const name = str(form, "name", 100).trim();
  const email = str(form, "email", 200).trim().toLowerCase();
  const role = str(form, "role", 20);
  const password = str(form, "password", 200);
  if (!name || !/^\S+@\S+\.\S+$/.test(email) || !ROLES.some((r) => r.id === role) || password.length < 10) {
    redirect("/admin/pengguna?err=data");
  }
  const db = await getDb();
  const [dup] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (dup) redirect("/admin/pengguna?err=email");
  const [made] = await db.insert(users).values({ name, email, role, passwordHash: await bcrypt.hash(password, 10) }).returning({ id: users.id });
  await audit(me, "pengguna", "dibuat", { type: "pengguna", id: made.id }, `${name}, peran ${role}`);
  redirect("/admin/pengguna?ok=dibuat");
}

export async function updateUser(form: FormData) {
  const me = await requirePermission("users");
  const id = Number(str(form, "userId", 10));
  const role = str(form, "role", 20);
  if (id === me.id) redirect("/admin/pengguna?err=diri");
  if (!ROLES.some((r) => r.id === role)) redirect("/admin/pengguna?err=data");
  const db = await getDb();
  const active = form.get("active") === "on";
  const [before] = await db.select({ name: users.name, role: users.role, active: users.active }).from(users).where(eq(users.id, id)).limit(1);
  await db.update(users).set({ role, active }).where(eq(users.id, id));
  if (before) {
    const changes = [before.role !== role ? `peran ${before.role} menjadi ${role}` : "", before.active !== active ? (active ? "diaktifkan" : "dinonaktifkan") : ""].filter(Boolean);
    if (changes.length) await audit(me, "pengguna", "diubah", { type: "pengguna", id }, `${before.name}: ${changes.join(", ")}`);
  }
  redirect("/admin/pengguna?ok=diubah");
}

export async function markAllRead() {
  const user = await requireUser();
  const db = await getDb();
  await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.userId, user.id), isNull(notifications.readAt)));
  redirect("/admin/notifikasi");
}
