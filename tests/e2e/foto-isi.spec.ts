import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { AKUN, banner, masukBerhasil, harapStatus } from "./helpers";

test.describe.configure({ mode: "serial" });

const kode = Date.now().toString(36);
const JUDUL = `Uji foto isi ${kode}`;
const SLUG = JUDUL.toLowerCase().replace(/[^a-z0-9]+/g, "-");

const foto = (w: number, h: number, r: number) =>
  sharp({ create: { width: w, height: h, channels: 3, background: { r, g: 120, b: 190 } } }).jpeg().toBuffer();

async function draf(page: Page, judul: string, isi: string) {
  await page.getByText("Tulis berita baru").first().click();
  await page.waitForURL(/\/admin\/berita\/\d+/);
  await page.fill("#title", judul);
  await page.fill("#summary", "Ringkasan uji foto di isi berita.");
  await page.fill("#body", isi);
  await page.selectOption("#categoryId", { label: "Teknologi" });
}

test("tombol Foto menyisipkan foto, lalu berita terbit menampilkannya lengkap", async ({ page, request }) => {
  await masukBerhasil(page, AKUN.editor);
  await draf(page, JUDUL, "Paragraf satu.\n\nParagraf dua.");
  const urlSebelum = page.url();
  await page.evaluate(() => (document.getElementById("body") as HTMLTextAreaElement).setSelectionRange(5, 5));

  await page.getByRole("button", { name: "Foto", exact: true }).click();
  await page.setInputFiles("#isi-foto-file", { name: "isi.jpg", mimeType: "image/jpeg", buffer: await foto(1400, 700, 40) });
  await expect(page.getByAltText("Pratinjau foto yang akan disisipkan")).toBeVisible();

  await page.getByRole("button", { name: "Sisipkan ke isi" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "teks alternatif" })).toBeVisible();
  expect(await page.inputValue("#body")).not.toContain("![");

  await page.fill("#isi-foto-alt", 'Dua orang [berjabat] tangan');
  await page.fill("#isi-foto-ket", 'Pertemuan "bilateral" di Jakarta');
  await page.press("#isi-foto-ket", "Enter");
  expect(page.url()).toBe(urlSebelum);
  await expect(page.locator(".photo-panel")).toHaveCount(0);

  const isi = await page.inputValue("#body");
  expect(isi).toMatch(/^Paragraf satu\.\n\n!\[Dua orang berjabat tangan\]\(\/uploads\/besar-1400x700-[a-z0-9]+-[0-9a-f]{8}\.webp "Pertemuan bilateral di Jakarta"\)\n\nParagraf dua\.$/);

  // Daftar periksa dihitung dari berita yang tersimpan, jadi simpan dulu.
  await page.click("button[value=simpan]");
  await expect(banner(page, "ok")).toBeVisible();
  await expect(page.getByText("Foto di isi berita hasil unggahan dan punya teks alternatif")).toBeVisible();
  await page.click("button[value=terbit]");
  await expect(banner(page, "ok")).toContainText(/terbit/i);

  await page.goto(`/berita/${SLUG}`);
  const fig = page.locator(".prose figure.body-fig");
  await expect(fig).toHaveCount(1);
  const img = fig.locator("img");
  await expect(img).toHaveAttribute("alt", "Dua orang berjabat tangan");
  await expect(img).toHaveAttribute("width", "1400");
  await expect(img).toHaveAttribute("height", "700");
  await expect(img).toHaveAttribute("loading", "lazy");
  expect(await img.getAttribute("srcset")).toMatch(/kecil-1400x700-.*\.webp 640w, \/uploads\/besar-1400x700-.*\.webp 1400w/);
  await img.scrollIntoViewIfNeeded();
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  await expect(fig.locator("figcaption")).toHaveText('Pertemuan bilateral di Jakarta');

  // Urutan: paragraf, foto, paragraf. Dan tidak ada tabrakan dengan teks di sekitarnya.
  const urut = await page.locator(".prose > *").evaluateAll((els) => els.map((e) => e.tagName));
  expect(urut).toEqual(["P", "FIGURE", "P"]);

  // Pembersihan foto yatim (masa tenggang 0 di server uji) tidak boleh menghapus foto yang dipakai isi berita,
  // dan pasangan kecilnya juga harus tetap ada.
  const besar = await img.getAttribute("src");
  const kecil = besar!.replace("/besar-", "/kecil-");
  expect((await request.get(besar!)).status()).toBe(200);
  const cron = await request.get("/api/cron/publish", { headers: { authorization: "Bearer rahasia-cron-uji" } });
  expect(cron.status()).toBe(200);
  expect((await request.get(besar!)).status(), "foto besar di isi berita").toBe(200);
  expect((await request.get(kecil)).status(), "pasangan kecil").toBe(200);
});

test("foto isi dari alamat luar atau tanpa alt menahan penerbitan dan tidak pernah jadi gambar", async ({ page, request }) => {
  const judul = `Uji foto luar ${kode}`;
  await masukBerhasil(page, AKUN.editor);
  await draf(page, judul, "Awal.\n\n![Pelacak](https://evil.example/pixel.png)\n\nAkhir.");
  await page.click("button[value=simpan]");
  await expect(banner(page, "ok")).toBeVisible();
  // Foto dari alamat luar membuat butir daftar periksa gagal, sehingga tombol Terbitkan tidak bisa ditekan.
  await expect(page.locator("button[value=terbit]")).toBeDisabled();
  const slug = judul.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  await harapStatus(await request.get(`/berita/${slug}`), 404, "tidak tampil karena belum terbit:");

  // Pratinjau: alamat luar tidak pernah jadi gambar. Paling jauh tampil sebagai tautan biasa yang bisa dilihat pembaca.
  const id = page.url().match(/berita\/(\d+)/)![1];
  await page.goto(`/admin/pratinjau/${id}`);
  await expect(page.locator(".prose img")).toHaveCount(0);
  await expect(page.locator('.prose a[href="https://evil.example/pixel.png"]')).toHaveCount(1);
});
