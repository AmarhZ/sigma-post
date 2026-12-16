import { expect, test } from "@playwright/test";
import { AKUN, banner, masukBerhasil } from "./helpers";

test.describe.configure({ mode: "serial" });

const kode = Date.now().toString(36);
const KATA = `zebrakuning${kode}`;
const TOPIK = `topikcari${kode}`;
let id = "";

test("draf ditemukan lewat judul, awalan kata di isi, nomor, penulis, dan topik", async ({ page }) => {
  await masukBerhasil(page, AKUN.penulis);
  await page.getByText("Tulis berita baru").first().click();
  await page.waitForURL(/\/admin\/berita\/\d+/);
  id = page.url().match(/berita\/(\d+)/)![1];
  await page.fill("#title", `Judul ${KATA} uji`);
  await page.fill("#summary", "Ringkasan uji pencarian.");
  await page.fill("#body", `Paragraf pembuka.\n\nKalimat tentang ${KATA}pelangi di dalam isi.`);
  await page.selectOption("#categoryId", { label: "Teknologi" });
  await page.fill("#tags", TOPIK);
  await page.click("button[value=simpan]");
  await expect(banner(page, "ok")).toBeVisible();

  const cari = async (q: string) => {
    await page.goto(`/admin/cari?q=${encodeURIComponent(q)}`);
    return page.locator(".found li").filter({ has: page.locator(`a[href="/admin/berita/${id}"]`) });
  };
  await expect(await cari(KATA)).toHaveCount(1); // judul
  await expect(await cari(`${KATA}pel`)).toHaveCount(1); // awalan kata di isi
  await expect(await cari(`#${id}`)).toHaveCount(1);
  await expect(await cari(id)).toHaveCount(1);
  await expect(await cari(TOPIK)).toHaveCount(1);
  await expect(await cari("Penulis Contoh")).not.toHaveCount(0);
  const kena = await cari(`${KATA}pel`);
  await expect(kena.locator("mark")).not.toHaveCount(0);
  await expect(kena.locator(".status.draf")).toBeVisible();
});

test("penulis hanya melihat bagian Berita; redaktur melihat laporan dan pengguna", async ({ page }) => {
  await masukBerhasil(page, AKUN.penulis);
  await page.goto("/admin/cari?q=redaktur");
  await expect(page.getByRole("heading", { name: /^Berita \(/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /^Pengguna/ })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /^Laporan pembaca/ })).toHaveCount(0);
  await expect(page.getByText("redaktur@sigmapost.example")).toHaveCount(0);
});

test("redaktur menemukan pengguna lewat email", async ({ page }) => {
  await masukBerhasil(page, AKUN.redaktur);
  await page.goto("/admin/cari?q=redaktur@sigma");
  await expect(page.getByRole("heading", { name: /^Pengguna/ })).toBeVisible();
  await expect(page.getByText("redaktur@sigmapost.example").first()).toBeVisible();
});

test("kueri pendek diberi petunjuk, karakter khusus tidak merusak kueri", async ({ page }) => {
  await masukBerhasil(page, AKUN.editor);
  await page.goto("/admin/cari?q=a");
  await expect(page.getByRole("status").filter({ hasText: "minimal 2 karakter" })).toBeVisible();
  for (const q of ["%%", "__", "100%", "a_b", "\\\\", "' or 1=1 --", "\"\"", "&:*|!()", "<script>"]) {
    const res = await page.goto(`/admin/cari?q=${encodeURIComponent(q)}`);
    expect(res?.status(), q).toBe(200);
    await expect(page.getByRole("heading", { name: /^Berita \(/ }), q).toBeVisible();
  }
  // "%" harfiah: tidak boleh cocok dengan semua berita.
  await page.goto("/admin/cari?q=%25%25");
  await expect(page.getByText(/Tidak ada berita yang cocok/)).toBeVisible();
});

test("tanpa login diarahkan ke halaman masuk", async ({ page }) => {
  await page.goto("/admin/cari?q=uji");
  await expect(page).toHaveURL(/\/admin\/masuk/);
});

test("tombol / memfokuskan kotak cari, dan tidak mencuri ketikan di kolom lain", async ({ page }) => {
  await masukBerhasil(page, AKUN.editor);
  await page.keyboard.press("/");
  await expect(page.locator(".admin-search input")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator(".admin-search input")).not.toBeFocused();

  await page.getByText("Tulis berita baru").first().click();
  await page.waitForURL(/\/admin\/berita\/\d+/);
  await page.focus("#title");
  await page.keyboard.type("/");
  await expect(page.locator("#title")).toBeFocused();
  expect(await page.inputValue("#title")).toContain("/");
  await page.focus("#body");
  await page.keyboard.type("/");
  await expect(page.locator("#body")).toBeFocused();
});
