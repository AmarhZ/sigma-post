import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { getDb } from "./db";
import { users, type User } from "./schema";
import { can } from "./permissions";

const COOKIE = "wl-session";
const MAX_AGE = 60 * 60 * 12;

function key(): Uint8Array {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) throw new Error("AUTH_SECRET belum diisi atau terlalu pendek (minimal 16 karakter).");
  return new TextEncoder().encode(s);
}

export async function createSession(userId: number): Promise<void> {
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(userId))
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(key());
  const jar = await cookies();
  jar.set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  jar.delete(COOKIE);
}

/** Pengguna aktif dari cookie sesi, atau null. Peran dibaca ulang dari basis data setiap kali. */
export async function getUser(): Promise<User | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    const id = Number(payload.sub);
    if (!Number.isInteger(id)) return null;
    const db = await getDb();
    const [u] = await db.select().from(users).where(eq(users.id, id)).limit(1);
    return u && u.active ? u : null;
  } catch {
    return null;
  }
}

export async function requireUser(): Promise<User> {
  const u = await getUser();
  if (!u) redirect("/admin/masuk");
  return u;
}

export async function requirePermission(permission: string): Promise<User> {
  const u = await requireUser();
  if (!can(u.role, permission)) redirect("/admin?akses=ditolak");
  return u;
}
