import { expect, type Page } from "@playwright/test";

export const PASSWORD = process.env.SEED_PASSWORD ?? "";
if (PASSWORD.length < 10) throw new Error("Isi SEED_PASSWORD (sama dengan yang dipakai saat db:seed) sebelum menjalankan uji.");

export const AKUN = {
  redaktur: "redaktur@sigmapost.example",
  editor: "editor@sigmapost.example",
  penulis: "penulis@sigmapost.example",
};

export async function masuk(page: Page, email: string, password = PASSWORD) {
  await page.goto("/admin/masuk");
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.click("button[type=submit]");
}

export async function masukBerhasil(page: Page, email: string) {
  await masuk(page, email);
  await expect(page).toHaveURL(/\/admin$/);
}

export async function keluar(page: Page) {
  await page.getByRole("button", { name: "Keluar", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/masuk/);
}

/** Banner status terakhir (hasil aksi). Pengumuman rute Next juga memakai role=alert, jadi pilih lewat kelas. */
export const banner = (page: Page, jenis: "ok" | "err") => page.locator(`.banner.${jenis}`).first();

/** Bagian "details" yang melipat kolom alamat foto manual. */
export async function bukaDetails(page: Page) {
  await page.evaluate(() => document.querySelectorAll("details").forEach((d) => (d.open = true)));
}

type Jawaban = { status(): number; headers(): Record<string, string>; text(): Promise<string> };

/**
 * Memeriksa kode status. Bila tidak cocok, pesan galat memuat header penting dan awal isi jawaban,
 * supaya log CI langsung menunjukkan halaman apa yang sebenarnya dijawab (bukan hanya "200 bukan 404").
 */
export async function harapStatus(r: Jawaban | null, diharapkan: number, label = ""): Promise<void> {
  if (!r) throw new Error(`${label} tidak ada jawaban`);
  if (r.status() === diharapkan) return;
  const h = r.headers();
  const penting = Object.fromEntries(["content-type", "cache-control", "x-nextjs-cache", "x-matched-path", "x-powered-by"].filter((k) => h[k]).map((k) => [k, h[k]]));
  const isi = (await r.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 600);
  throw new Error(`${label} status ${r.status()}, diharapkan ${diharapkan}. Header: ${JSON.stringify(penting)}. Isi: ${isi}`);
}
