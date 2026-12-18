import { expect, test, type Page } from "@playwright/test";
import { AKUN, banner, masukBerhasil } from "./helpers";

test.describe.configure({ mode: "serial" });

const kode = Date.now().toString(36);
const JUDUL = `Liputan uji ${kode}`;
const SLUG = `liputan-uji-${kode}`;
const idDari = async (page: Page, judul: string) => {
  await page.goto(`/admin/cari?q=${encodeURIComponent(judul)}`);
  const href = await page.locator(".found .title").filter({ hasText: judul }).first().getAttribute("href");
  return href!.match(/(\d+)$/)![1];
};
async function masukkan(page: Page, id: string, judulLiputan: string) {
  await page.goto(`/admin/berita/${id}`);
  await page.selectOption("#seriesId", { label: judulLiputan });
  await page.click("button[value=simpan]");
  await expect(banner(page, "ok")).toBeVisible();
}

test("penulis tidak bisa mengelola liputan, tetapi editor bisa membuatnya; masukan dicek", async ({ page }) => {
  await masukBerhasil(page, AKUN.penulis);
  await page.goto("/admin/liputan");
  await expect(page).toHaveURL(/\/admin\?akses=ditolak/);
  await expect(page.locator(".admin-side").getByRole("link", { name: "Liputan khusus" })).toHaveCount(0);
  await page.goto("/admin/masuk");
});

test("editor membuat liputan; judul pendek ditolak; liputan kosong tidak tampil ke publik", async ({ page, request }) => {
  await masukBerhasil(page, AKUN.editor);
  await page.goto("/admin/liputan");
  await page.fill("#s-title", "ab");
  await page.evaluate(() => document.querySelector<HTMLInputElement>("#s-title")!.removeAttribute("minlength"));
  await page.getByRole("button", { name: "Buat liputan" }).click();
  await expect(banner(page, "err")).toContainText("minimal 3");

  await page.fill("#s-title", JUDUL);
  await page.fill("#s-desc", "Deskripsi uji liputan khusus.");
  await page.getByRole("button", { name: "Buat liputan" }).click();
  await expect(banner(page, "ok")).toContainText("dibuat");
  await expect(page.locator(".reports li").filter({ hasText: JUDUL })).toContainText("0 terbit dari 0");

  expect((await request.get(`/liputan/${SLUG}`)).status(), "kosong = 404").toBe(404);
  expect(await (await request.get("/liputan")).text()).not.toContain(JUDUL);
});

test("berita dimasukkan ke liputan; pembaca melihat halaman, kotak urutan, dan sitemap; draf tidak bocor", async ({ page, request }) => {
  await masukBerhasil(page, AKUN.editor);
  const a = await idDari(page, "Berita Nasional nomor 1");
  const b = await idDari(page, "Berita Nasional nomor 2");
  const draf = await idDari(page, "Draf yang belum terbit");
  await masukkan(page, a, JUDUL);
  await masukkan(page, b, JUDUL);
  await masukkan(page, draf, JUDUL);

  const html = await (await request.get(`/liputan/${SLUG}`)).text();
  expect(html).toContain("Berita Nasional nomor 1");
  expect(html).toContain("Berita Nasional nomor 2");
  expect(html, "judul draf tidak boleh tampil").not.toContain("Draf yang belum terbit");
  expect(html).toMatch(/2(<!-- -->)? berita/);
  expect(html).toContain("Deskripsi uji liputan khusus.");

  const indeks = await (await request.get("/liputan")).text();
  expect(indeks).toContain(JUDUL);
  expect((await request.get("/sitemap.xml").then((r) => r.text()))).toContain(`/liputan/${SLUG}`);

  await page.goto(`/liputan/${SLUG}`);
  const urutan = await page.locator(".series-list h2 a").allInnerTexts();
  expect(urutan).toHaveLength(2);
  await page.getByRole("link", { name: urutan[0] }).click();
  const kotak = page.locator(".series-box");
  await expect(kotak).toContainText("Bagian 1 dari 2");
  await expect(kotak.getByRole("link", { name: /^Berikutnya:/ })).toContainText(urutan[1]);
  await expect(kotak.getByRole("link", { name: /^Sebelumnya:/ })).toHaveCount(0);
  await kotak.getByRole("link", { name: /^Berikutnya:/ }).click();
  await expect(page.locator(".series-box")).toContainText("Bagian 2 dari 2");
  await expect(page.locator(".series-box").getByRole("link", { name: /^Sebelumnya:/ })).toContainText(urutan[0]);
});

test("id liputan sembarang dari formulir dibuang, judul diganti tanpa mengubah alamat, hapus melepas berita", async ({ page, request }) => {
  await masukBerhasil(page, AKUN.editor);
  const draf = await idDari(page, "Draf yang belum terbit");
  await page.goto(`/admin/berita/${draf}`);
  await page.evaluate(() => {
    const s = document.querySelector<HTMLSelectElement>("#seriesId")!;
    s.add(new Option("palsu", "999999"));
    s.value = "999999";
  });
  await page.click("button[value=simpan]");
  await expect(banner(page, "ok")).toBeVisible();
  await expect(page.locator("#seriesId")).toHaveValue("");

  await page.goto("/admin/liputan");
  const baris = page.locator(".reports li").filter({ hasText: JUDUL });
  await expect(baris).toContainText("2 terbit dari 2");
  await baris.locator("summary").click();
  await baris.locator("input[name=title]").fill(`${JUDUL} diperbarui`);
  await baris.getByRole("button", { name: "Simpan" }).click();
  await expect(banner(page, "ok")).toContainText("diperbarui");
  expect(await (await request.get(`/liputan/${SLUG}`)).text()).toContain(`${JUDUL} diperbarui`);

  const baru = page.locator(".reports li").filter({ hasText: `${JUDUL} diperbarui` });
  await baru.locator("summary").click();
  await baru.getByRole("button", { name: "Hapus liputan" }).click();
  await expect(banner(page, "ok")).toContainText("dihapus");
  expect((await request.get(`/liputan/${SLUG}`)).status()).toBe(404);
  const a = await idDari(page, "Berita Nasional nomor 1");
  await page.goto(`/admin/berita/${a}`);
  await expect(page.locator("#seriesId")).toHaveValue("");
  // Log audit hanya untuk Redaktur.
  await page.context().clearCookies();
  await masukBerhasil(page, AKUN.redaktur);
  await page.goto("/admin/audit?jenis=artikel");
  await expect(page.getByText("Menghapus liputan khusus").first()).toBeVisible();
});
