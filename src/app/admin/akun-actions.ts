"use server";

import bcrypt from "bcryptjs";
import { eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { createSession, requirePermission, requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { users } from "@/lib/schema";
import { audit } from "@/lib/audit";
import { BLOCKED_MESSAGE, clearAccount, clientIp, isBlocked, recordFailure } from "@/lib/ratelimit";
import { decryptSecret, encryptSecret, generateRecoveryCodes, generateSecret, normalizeRecovery, verifyTotp } from "@/lib/totp";

const str = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").slice(0, max);

export type FormState = { error?: string; ok?: string; codes?: string[] } | null;

/** Memeriksa kata sandi saat ini, dengan pembatasan percobaan yang sama seperti login. */
async function checkPassword(userId: number, hash: string, password: string): Promise<string | null> {
  const keys = { account: `sandi:${userId}`, ip: `ip:${await clientIp()}` };
  if (await isBlocked(keys)) return BLOCKED_MESSAGE;
  if (!(await bcrypt.compare(password, hash))) {
    await recordFailure(keys);
    return "Kata sandi saat ini salah.";
  }
  await clearAccount(keys.account);
  return null;
}

export async function changePassword(_p: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser(true);
  const current = str(form, "current");
  const next = str(form, "next");
  const again = str(form, "again");
  const bad = await checkPassword(user.id, user.passwordHash, current);
  if (bad) return { error: bad };
  if (next.length < 10) return { error: "Kata sandi baru minimal 10 karakter." };
  if (next !== again) return { error: "Kata sandi baru dan konfirmasinya tidak sama." };
  if (next === current) return { error: "Kata sandi baru harus berbeda dari yang lama." };
  const db = await getDb();
  const [u] = await db
    .update(users)
    .set({ passwordHash: await bcrypt.hash(next, 10), sessionVersion: sql`${users.sessionVersion} + 1` })
    .where(eq(users.id, user.id))
    .returning();
  await createSession(u); // sesi di perangkat lain otomatis tidak berlaku lagi
  await audit(user, "akun", "kata-sandi-diganti");
  return { ok: "Kata sandi diganti. Perangkat lain harus masuk ulang." };
}

export async function signOutEverywhere() {
  const user = await requireUser(true);
  const db = await getDb();
  const [u] = await db.update(users).set({ sessionVersion: sql`${users.sessionVersion} + 1` }).where(eq(users.id, user.id)).returning();
  await createSession(u);
  await audit(user, "akun", "keluar-dari-perangkat-lain");
  redirect("/admin/akun?ok=semua-keluar");
}

export async function startTwoFactor() {
  const user = await requireUser(true);
  if (!user.totpEnabled) {
    const db = await getDb();
    await db.update(users).set({ totpSecret: encryptSecret(generateSecret()) }).where(eq(users.id, user.id));
  }
  redirect("/admin/akun");
}

export async function cancelSetup() {
  const user = await requireUser(true);
  if (!user.totpEnabled) {
    const db = await getDb();
    await db.update(users).set({ totpSecret: null }).where(eq(users.id, user.id));
  }
  redirect("/admin/akun");
}

async function newCodes(): Promise<{ plain: string[]; hashed: string[] }> {
  const plain = generateRecoveryCodes();
  const hashed = await Promise.all(plain.map((c) => bcrypt.hash(normalizeRecovery(c), 10)));
  return { plain, hashed };
}

export async function confirmTwoFactor(_p: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser(true);
  if (user.totpEnabled || !user.totpSecret) return { error: "Mulai pengaturan dari awal." };
  const keys = { account: `2fa:${user.id}`, ip: `ip:${await clientIp()}` };
  if (await isBlocked(keys)) return { error: BLOCKED_MESSAGE };
  const step = verifyTotp(decryptSecret(user.totpSecret), str(form, "kode", 20));
  if (step === null) {
    await recordFailure(keys);
    return { error: "Kode salah. Pastikan jam ponsel akurat, lalu masukkan kode 6 digit terbaru." };
  }
  const { plain, hashed } = await newCodes();
  const db = await getDb();
  await db.update(users).set({ totpEnabled: true, totpLastStep: step, recoveryCodes: hashed }).where(eq(users.id, user.id));
  await clearAccount(keys.account);
  await audit(user, "akun", "dua-langkah-aktif");
  return { ok: "Verifikasi dua langkah aktif.", codes: plain };
}

export async function regenerateRecovery(_p: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser(true);
  if (!user.totpEnabled) return { error: "Verifikasi dua langkah belum aktif." };
  const bad = await checkPassword(user.id, user.passwordHash, str(form, "current"));
  if (bad) return { error: bad };
  const { plain, hashed } = await newCodes();
  const db = await getDb();
  await db.update(users).set({ recoveryCodes: hashed }).where(eq(users.id, user.id));
  await audit(user, "akun", "kode-pemulihan-baru");
  return { ok: "Kode pemulihan baru dibuat. Kode lama tidak berlaku lagi.", codes: plain };
}

export async function disableTwoFactor(_p: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser(true);
  if (!user.totpEnabled || !user.totpSecret) return { error: "Verifikasi dua langkah belum aktif." };
  const bad = await checkPassword(user.id, user.passwordHash, str(form, "current"));
  if (bad) return { error: bad };
  const step = verifyTotp(decryptSecret(user.totpSecret), str(form, "kode", 20));
  if (step === null) return { error: "Kode 6 digit salah." };
  const db = await getDb();
  await db
    .update(users)
    .set({ totpEnabled: false, totpSecret: null, recoveryCodes: [], totpLastStep: 0 })
    .where(eq(users.id, user.id));
  await audit(user, "akun", "dua-langkah-mati");
  redirect("/admin/akun?ok=dua-langkah-mati");
}

/** Redaktur mengatur ulang dua langkah milik orang lain, misalnya saat ponselnya hilang. */
export async function resetUserTwoFactor(form: FormData) {
  const me = await requirePermission("users");
  const id = Number(str(form, "userId", 10));
  if (!Number.isInteger(id) || id === me.id) redirect("/admin/pengguna?err=diri");
  const db = await getDb();
  const [target] = await db.select({ name: users.name }).from(users).where(eq(users.id, id)).limit(1);
  await db
    .update(users)
    .set({ totpEnabled: false, totpSecret: null, recoveryCodes: [], totpLastStep: 0, sessionVersion: sql`${users.sessionVersion} + 1` })
    .where(eq(users.id, id));
  await audit(me, "pengguna", "dua-langkah-diatur-ulang", { type: "pengguna", id }, target?.name ?? "");
  redirect("/admin/pengguna?ok=dua-langkah-diatur-ulang");
}

export async function updateProfile(form: FormData) {
  const user = await requireUser(true);
  const bio = str(form, "bio", 300).replace(/\s+/g, " ").trim();
  const db = await getDb();
  await db.update(users).set({ bio }).where(eq(users.id, user.id));
  redirect("/admin/akun?ok=profil");
}
