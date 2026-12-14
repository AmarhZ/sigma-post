import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { getDb } from "../src/lib/db";
import { categories, homepage, users } from "../src/lib/schema";
import { CATEGORIES } from "./kategori";

/**
 * Isi awal untuk situs sungguhan: kategori, pengaturan beranda, dan satu akun Redaktur milik Anda.
 * Tidak ada berita contoh dan tidak ada akun contoh. Kata sandi tidak dicetak.
 *
 * Wajib: ADMIN_EMAIL, ADMIN_NAME, ADMIN_PASSWORD (minimal 12 karakter).
 */
async function main() {
  const email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
  const name = (process.env.ADMIN_NAME ?? "").trim();
  const password = process.env.ADMIN_PASSWORD ?? "";
  if (!/^\S+@\S+\.\S+$/.test(email) || !name || password.length < 12) {
    throw new Error("Isi ADMIN_EMAIL, ADMIN_NAME, dan ADMIN_PASSWORD (minimal 12 karakter).");
  }
  const db = await getDb();

  for (const [i, [slug, label]] of CATEGORIES.entries()) {
    await db.insert(categories).values({ slug, name: label, position: i }).onConflictDoNothing();
  }
  await db.insert(homepage).values({ id: 1, tickerOn: true, tickerText: "Terkini", picks: [] }).onConflictDoNothing();

  const [exists] = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
  if (exists) {
    console.log("Akun dengan email itu sudah ada, tidak diubah.");
  } else {
    await db.insert(users).values({ name, email, role: "redaktur", passwordHash: await bcrypt.hash(password, 10) });
    console.log(`Akun Redaktur dibuat untuk ${email}. Masuk di /admin/masuk, lalu aktifkan verifikasi dua langkah di Akun saya.`);
  }
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
