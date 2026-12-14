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
