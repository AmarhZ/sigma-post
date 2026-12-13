import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb } from "./db";
import { users, type User } from "./schema";
import { can } from "./permissions";

const COOKIE = "wl-session";
const PENDING = "wl-2fa";
const MAX_AGE = 60 * 60 * 12;
const PENDING_AGE = 5 * 60;

function key(): Uint8Array {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) throw new Error("AUTH_SECRET belum diisi atau terlalu pendek (minimal 16 karakter).");
  return new TextEncoder().encode(s);
}

const cookieBase = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

/** Sesi penuh. Claim "v" harus sama dengan session_version pengguna, jadi menaikkannya mencabut semua sesi lama. */
export async function createSession(user: Pick<User, "id" | "sessionVersion">): Promise<void> {
  const token = await new SignJWT({ v: user.sessionVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(user.id))
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(key());
  const jar = await cookies();
  jar.set(COOKIE, token, { ...cookieBase, maxAge: MAX_AGE });
  jar.delete(PENDING);
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  jar.delete(COOKIE);
  jar.delete(PENDING);
}

/** Kata sandi sudah benar, kode dua langkah belum. Cookie ini tidak memberi akses ke apa pun. */
export async function createPending(userId: number): Promise<void> {
  const token = await new SignJWT({ purpose: "2fa" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(userId))
    .setIssuedAt()
    .setExpirationTime(`${PENDING_AGE}s`)
    .sign(key());
  const jar = await cookies();
  jar.set(PENDING, token, { ...cookieBase, maxAge: PENDING_AGE });
}

export async function readPending(): Promise<number | null> {
  const jar = await cookies();
  const token = jar.get(PENDING)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    if (payload.purpose !== "2fa") return null;
    const id = Number(payload.sub);
    return Number.isInteger(id) ? id : null;
  } catch {
    return null;
  }
}

export async function clearPending(): Promise<void> {
  (await cookies()).delete(PENDING);
}

/** Pengguna aktif dari cookie sesi, atau null. Peran dibaca ulang dari basis data setiap kali. */
export async function getUser(): Promise<User | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const secret = key(); // AUTH_SECRET kosong harus gagal keras, bukan diam-diam mengeluarkan semua orang
  let id: number;
  let version: unknown;
  try {
    const { payload } = await jwtVerify(token, secret);
    id = Number(payload.sub);
    version = payload.v;
  } catch {
    return null; // token rusak atau kedaluwarsa
  }
  if (!Number.isInteger(id)) return null;
  // Galat database sengaja tidak ditelan di sini: lebih baik halaman gagal daripada pengguna diam-diam dikeluarkan.
  const db = await getDb();
  const [u] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!u || !u.active || version !== u.sessionVersion) return null;
  return u;
}

/** Dengan REQUIRE_2FA=1, Editor dan Redaktur tanpa dua langkah hanya boleh membuka halaman Akun (allowSetup). */
export function needsTwoFactorSetup(u: User): boolean {
  return process.env.REQUIRE_2FA === "1" && u.role !== "penulis" && !u.totpEnabled;
}

export async function requireUser(allowSetup = false): Promise<User> {
  const u = await getUser();
  if (!u) redirect("/admin/masuk");
  if (!allowSetup && needsTwoFactorSetup(u)) redirect("/admin/akun?wajib=1");
  return u;
}

export async function requirePermission(permission: string): Promise<User> {
  const u = await requireUser();
  if (!can(u.role, permission)) redirect("/admin?akses=ditolak");
  return u;
}
