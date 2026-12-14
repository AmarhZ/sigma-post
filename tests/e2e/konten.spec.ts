import { expect, test, type Page } from "@playwright/test";
import { AKUN, banner, keluar, masukBerhasil } from "./helpers";

// Topik, halaman penulis, koreksi, dan log audit. Berurutan karena memakai berita yang sama.
test.describe.configure({ mode: "serial" });

const kode = Date.now().toString(36);
const JUDUL = `Uji konten ${kode}`;
const SLUG = JUDUL.toLowerCase().replace(/[^a-z0-9]+/g, "-");
const TOPIK_A = `Pemilu Uji ${kode}`;
const TOPIK_B = `Anggaran Uji ${kode}`;
const TOPIK_RAHASIA = `Rahasia Uji ${kode}`;
const slugTopik = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-");
let idBerita = "";
let idPenulis = "";

async function buatBerita(page: Page, judul: string, tags: string): Promise<string> {
  await page.getByText("Tulis berita baru").first().click();
  await page.waitForURL(/\/admin\/berita\/\d+/);
  const id = page.url().match(/berita\/(\d+)/)![1];
  await page.fill("#title", judul);
  await page.fill("#summary", "Ringkasan uji konten.");
  await page.fill("#body", "Isi uji konten.");
  await page.selectOption("#categoryId", { label: "Teknologi" });
  await page.fill("#tags", tags);
  await page.click("button[value=simpan]");
  await expect(banner(page, "ok")).toBeVisible();
  return id;
}

test("topik: dirapikan saat disimpan, tampil di berita terbit, dan halaman topik memuatnya", async ({ page, browser }) => {
  await masukBerhasil(page, AKUN.editor);
  idBerita = await buatBerita(page, JUDUL, `${TOPIK_A}, ${TOPIK_B.toUpperCase()} ,  ${TOPIK_A.toLowerCase()}, `);
  // Duplikat (menurut slug) dibuang, urutan tampil menurut abjad.
  const nilai = await page.inputValue("#tags");
  expect(nilai.split(",").map((t) => t.trim())).toHaveLength(2);
  await page.fill("#imageAlt", "");
  await page.click("button[value=terbit]");
  await expect(banner(page, "ok")).toContainText(/terbit/i);

  const tamu = await (await browser.newContext()).newPage();
  await tamu.goto(`/berita/${SLUG}`);
  const topik = tamu.getByRole("navigation", { name: "Topik" });
  await expect(topik.getByRole("link")).toHaveCount(2);
  const ld = JSON.parse((await tamu.locator("script[type='application/ld+json']").first().textContent()) ?? "{}");
  expect(ld.keywords).toContain("Pemilu Uji");
  await topik.getByRole("link", { name: TOPIK_A, exact: false }).first().click();
  await expect(tamu).toHaveURL(new RegExp(`/topik/${slugTopik(TOPIK_A)}`));
  await expect(tamu.locator("h1")).toContainText(TOPIK_A);
  await expect(tamu.getByRole("link", { name: JUDUL }).first()).toBeVisible();
  expect(await (await tamu.request.get("/sitemap.xml")).text()).toContain(`/topik/${slugTopik(TOPIK_A)}`);
  await tamu.context().close();
});

test("topik dari draf tidak bocor, dan topik yang tidak ada 404", async ({ page, browser }) => {
  await masukBerhasil(page, AKUN.editor);
  await buatBerita(page, `Draf rahasia ${kode}`, TOPIK_RAHASIA);
  const tamu = await (await browser.newContext()).newPage();
  expect((await tamu.goto(`/topik/${slugTopik(TOPIK_RAHASIA)}`))?.status()).toBe(404);
  expect((await tamu.goto("/topik/tidak-ada-sama-sekali"))?.status()).toBe(404);
  expect(await (await tamu.request.get("/sitemap.xml")).text()).not.toContain(slugTopik(TOPIK_RAHASIA));
  await tamu.context().close();
});

test("topik: paling banyak lima, dan tanda berbahaya tidak merusak halaman", async ({ page }) => {
  await masukBerhasil(page, AKUN.editor);
  await page.goto(`/admin/berita/${idBerita}`);
  const ambil = page.getByRole("button", { name: "Ambil alih" });
  if (await ambil.count()) await ambil.click();
  await page.fill("#tags", `a${kode}1, b${kode}2, c${kode}3, d${kode}4, e${kode}5, f${kode}6, <script>alert(1)</script>`);
  await page.click("button[value=simpan]");
  await expect(banner(page, "ok")).toBeVisible();
  expect((await page.inputValue("#tags")).split(",")).toHaveLength(5);
  await page.fill("#tags", `${TOPIK_A}, ${TOPIK_B}`);
  await page.click("button[value=simpan]");
  await expect(banner(page, "ok")).toBeVisible();
});

test("halaman penulis: profil, daftar tulisan, tanpa data pribadi", async ({ page, browser }) => {
  await masukBerhasil(page, AKUN.editor);
  await page.goto("/admin/akun");
  await page.fill("#bio", `Editor uji ${kode} yang suka data.`);
  await page.getByRole("button", { name: "Simpan profil" }).click();
  await expect(banner(page, "ok")).toContainText("Profil disimpan");

  const tamu = await (await browser.newContext()).newPage();
  await tamu.goto(`/berita/${SLUG}`);
  const link = tamu.locator(".byline a").first();
  idPenulis = ((await link.getAttribute("href")) ?? "").split("/").pop()!;
  await link.click();
  await expect(tamu).toHaveURL(/\/penulis\/\d+/);
  await expect(tamu.locator("h1")).toContainText("Editor");
  await expect(tamu.locator("body")).toContainText(`Editor uji ${kode}`);
  await expect(tamu.getByRole("link", { name: JUDUL }).first()).toBeVisible();
  const teks = await tamu.locator("body").innerText();
  expect(teks).not.toContain("@sigmapost.example");
  expect(await tamu.content()).not.toMatch(/password|totp|session_version/i);
  for (const buruk of ["/penulis/999999", "/penulis/abc", "/penulis/-1", "/penulis/1e3"]) {
    expect((await tamu.goto(buruk))?.status(), buruk).toBe(404);
  }
  expect(await (await tamu.request.get("/sitemap.xml")).text()).toContain(`/penulis/${idPenulis}`);
  await tamu.context().close();
});

test("koreksi: muncul di daftar dan di berita, hilang saat dikosongkan, draf tidak tampil", async ({ page, browser }) => {
  await masukBerhasil(page, AKUN.editor);
  await page.goto(`/admin/berita/${idBerita}`);
  const ambil = page.getByRole("button", { name: "Ambil alih" });
  if (await ambil.count()) await ambil.click();
  const catatan = `Semula tertulis angka salah (${kode}), yang benar 12 persen.`;
  await page.fill("#correctionNote", catatan);
  await page.click("button[value=simpan]");
  await expect(banner(page, "ok")).toBeVisible();

  const tamu = await (await browser.newContext()).newPage();
  await tamu.goto("/koreksi");
  await expect(tamu.getByRole("heading", { level: 1, name: "Koreksi" })).toBeVisible();
  const butir = tamu.locator(".correction-list li", { hasText: JUDUL });
  await expect(butir).toContainText(catatan);
  await expect(butir).toContainText(/dikoreksi \d{1,2} \w+ \d{4}/);
  await tamu.goto(`/berita/${SLUG}`);
  await expect(tamu.locator("aside.correction")).toContainText(catatan);
  await expect(tamu.locator("aside.correction strong")).toContainText(/Catatan koreksi, \d/);
  await expect(tamu.getByRole("link", { name: "Koreksi" }).first()).toBeVisible(); // tautan di footer

  await page.fill("#correctionNote", "");
  await page.click("button[value=simpan]");
  await expect(banner(page, "ok")).toBeVisible();
  await tamu.goto("/koreksi");
  await expect(tamu.locator(".correction-list li", { hasText: JUDUL })).toHaveCount(0);

  // Draf dengan catatan koreksi tidak boleh muncul di daftar publik.
  await page.goto("/admin");
  await buatBerita(page, `Draf koreksi ${kode}`, "");
  await page.fill("#correctionNote", "Catatan pada draf.");
  await page.click("button[value=simpan]");
  await expect(banner(page, "ok")).toBeVisible();
  await tamu.goto("/koreksi");
  await expect(tamu.locator("body")).not.toContainText("Catatan pada draf.");
  await tamu.context().close();
});

test("log audit: hanya Redaktur, mencatat kejadian penting, tanpa isi berita", async ({ page, browser }) => {
  // Editor dan penulis tidak boleh membukanya.
  await masukBerhasil(page, AKUN.editor);
  await page.goto("/admin/audit");
  await expect(page).not.toHaveURL(/\/admin\/audit$/);
  await keluar(page);

  await masukBerhasil(page, AKUN.redaktur);
  await page.goto("/admin/audit");
  await expect(page.getByRole("heading", { level: 1, name: "Log audit" })).toBeVisible();
  const tabel = page.locator(".audit-table");
  const baris = tabel.locator("tr", { hasText: JUDUL });
  await expect(baris.filter({ hasText: "Menerbitkan" })).toHaveCount(1);
  await expect(baris.filter({ hasText: "Editor" }).first()).toBeVisible();
  await expect(baris.filter({ hasText: "catatan koreksi" }).first()).toBeVisible();
  await expect(tabel.locator("tr", { hasText: "Masuk" }).first()).toBeVisible();
  const semua = await page.locator("main, #isi").first().innerText();
  expect(semua).not.toContain("Isi uji konten.");
  expect(semua).not.toMatch(/sandi-|ujicoba|kata sandi:/i);

  await page.getByRole("navigation", { name: "Saring log" }).getByRole("link", { name: "Berita", exact: true }).click();
  await expect(page).toHaveURL(/jenis=artikel/);
  await expect(page.locator(".audit-table tr", { hasText: "Masuk" })).toHaveCount(0);
  await page.goto("/admin/audit?jenis=bukan-jenis");
  await expect(page.locator(".audit-table")).toBeVisible(); // jenis tak dikenal diabaikan, bukan galat
  await page.goto("/admin/audit?halaman=9999");
  await expect(page.locator("body")).toBeVisible();

  // Tamu tidak bisa membukanya.
  const tamu = await (await browser.newContext()).newPage();
  await tamu.goto("/admin/audit");
  await expect(tamu).toHaveURL(/\/admin\/masuk/);
  await tamu.context().close();
});
