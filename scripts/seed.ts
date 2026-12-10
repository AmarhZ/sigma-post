import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { getDb } from "../src/lib/db";
import { articles, categories, homepage, users } from "../src/lib/schema";
import { slugify } from "../src/lib/format";

const CATEGORIES = [
  ["nasional", "Nasional"],
  ["dunia", "Dunia"],
  ["ekonomi", "Ekonomi"],
  ["teknologi", "Teknologi"],
  ["olahraga", "Olahraga"],
  ["hiburan", "Hiburan"],
  ["gaya-hidup", "Gaya Hidup"],
  ["opini", "Opini"],
] as const;

const SAMPLE_BODY = [
  "Ini adalah isi contoh untuk menguji tata letak halaman artikel. Teks ini dibuat oleh skrip seed dan bukan berita sungguhan.",
  "## Subjudul contoh",
  "Paragraf kedua memperlihatkan jarak antarparagraf dan panjang baris di layar lebar maupun ponsel. Ganti atau hapus semua berita berlabel [Contoh] sebelum situs dibuka untuk umum.",
  "> Kutipan contoh untuk menguji tampilan kutipan.",
  "- Butir daftar pertama\n- Butir daftar kedua",
  "Paragraf penutup contoh.",
].join("\n\n");

async function main() {
  const password = process.env.SEED_PASSWORD;
  if (!password || password.length < 10) {
    throw new Error("Isi SEED_PASSWORD (minimal 10 karakter) sebelum menjalankan seed.");
  }
  const db = await getDb();

  for (const [i, [slug, name]] of CATEGORIES.entries()) {
    await db.insert(categories).values({ slug, name, position: i }).onConflictDoNothing();
  }
  const cats = await db.select().from(categories);

  const hash = await bcrypt.hash(password, 10);
  const seedUsers = [
    { name: "Redaktur Contoh", email: "redaktur@sigmapost.example", role: "redaktur" },
    { name: "Editor Contoh", email: "editor@sigmapost.example", role: "editor" },
    { name: "Penulis Contoh", email: "penulis@sigmapost.example", role: "penulis" },
  ];
  for (const u of seedUsers) {
    await db.insert(users).values({ ...u, passwordHash: hash }).onConflictDoNothing();
  }
  const [author] = await db.select().from(users).where(eq(users.email, "penulis@sigmapost.example"));

  const existing = await db.select({ id: articles.id }).from(articles).limit(1);
  if (!existing.length) {
    const now = Date.now();
    let n = 0;
    for (const c of cats) {
      for (let k = 1; k <= 2; k++) {
        const title = `[Contoh] Berita ${c.name} nomor ${k}`;
        await db.insert(articles).values({
          slug: slugify(title),
          title,
          summary: `Ringkasan contoh untuk kategori ${c.name}. Data ini dibuat oleh skrip seed.`,
          body: SAMPLE_BODY,
          kind: c.slug === "opini" ? "opini" : "berita",
          categoryId: c.id,
          authorId: author.id,
          status: "terbit",
          publishedAt: new Date(now - (n++ * 3 + 1) * 3600_000),
          metaDescription: `Berita contoh ${c.name}`,
        });
      }
    }
    const [draft] = cats;
    await db.insert(articles).values({
      slug: "contoh-draf-belum-terbit",
      title: "[Contoh] Draf yang belum terbit",
      summary: "",
      body: "Draf ini sengaja belum lengkap, untuk mencoba daftar periksa penerbitan.",
      categoryId: draft.id,
      authorId: author.id,
      status: "draf",
    });
  }
  await db.insert(homepage).values({ id: 1, tickerOn: true, tickerText: "Terkini", picks: [] }).onConflictDoNothing();
  console.log("Seed selesai. Akun: redaktur@sigmapost.example, editor@sigmapost.example, penulis@sigmapost.example (kata sandi dari SEED_PASSWORD).");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
