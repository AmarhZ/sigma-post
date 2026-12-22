import { expect, test, type Page } from "@playwright/test";
import { AKUN, banner, masukBerhasil, harapStatus } from "./helpers";

test.describe.configure({ mode: "serial" });

const JUDUL = `Uji editor ${Date.now().toString(36)}`;
let id = "";

async function ketik(page: Page, sel: string, teks: string) {
  await page.fill(sel, teks);
}
const pilih = (page: Page, dari: number, sampai: number) =>
  page.evaluate(([a, b]) => { const t = document.getElementById("body") as HTMLTextAreaElement; t.focus(); t.setSelectionRange(a, b); }, [dari, sampai]);

test("toolbar: subjudul, kutipan, daftar, tebal, miring, tautan, dan pintasan", async ({ page }) => {
  await masukBerhasil(page, AKUN.penulis);
  await page.getByText("Tulis berita baru").first().click();
  await page.waitForURL(/\/admin\/berita\/\d+/);
  id = page.url().match(/berita\/(\d+)/)![1];

  const body = page.locator("#body");
  await body.fill("Judul bagian\n\nKalimat penting di sini\n\nbutir satu\nbutir dua");

  await pilih(page, 3, 3);
  await page.getByRole("button", { name: "Subjudul" }).click();
  await expect(body).toHaveValue(/^## Judul bagian\n\n/);
  await page.getByRole("button", { name: "Subjudul" }).click(); // tekan lagi: lepas
  await expect(body).toHaveValue(/^Judul bagian\n\n/);

  const v = await body.inputValue();
  const a = v.indexOf("penting");
  await pilih(page, a, a + "penting".length);
  await page.getByRole("button", { name: "Tebal" }).click();
  await expect(body).toHaveValue(/Kalimat \*\*penting\*\* di sini/);
  await page.keyboard.press("Control+b"); // pintasan: lepas lagi
  await expect(body).toHaveValue(/Kalimat penting di sini/);
  await page.keyboard.press("Control+b");
  await page.keyboard.press("Control+i");
  await expect(body).toHaveValue(/\*{3}penting\*{3}/);
  await page.keyboard.press("Control+i");
  await page.keyboard.press("Control+b");

  const v2 = await body.inputValue();
  const b = v2.indexOf("butir satu");
  await pilih(page, b, v2.length);
  await page.getByRole("button", { name: "Daftar" }).click();
  await expect(body).toHaveValue(/- butir satu\n- butir dua$/);

  await body.fill("lihat laporan ini");
  await pilih(page, 6, 13);
  await page.getByRole("button", { name: "Tautan" }).click();
  await expect(body).toHaveValue("lihat [laporan](https://) ini");
  const terpilih = await page.evaluate(() => { const t = document.getElementById("body") as HTMLTextAreaElement; return t.value.slice(t.selectionStart, t.selectionEnd); });
  expect(terpilih).toBe("https://");
});

test("toolbar: tombol cukup besar dan terbaca pembaca layar", async ({ page }) => {
  await masukBerhasil(page, AKUN.penulis);
  await page.goto(`/admin/berita/${id}`);
  const tb = page.getByRole("toolbar", { name: "Format isi berita" });
  await expect(tb).toBeVisible();
  for (const btn of await tb.getByRole("button").all()) {
    const box = await btn.boundingBox();
    expect(box!.height, await btn.innerText()).toBeGreaterThanOrEqual(44);
    expect(box!.width).toBeGreaterThanOrEqual(44);
  }
});

test("simpan otomatis: judul dan isi bertahan tanpa menekan Simpan, tanpa membuat revisi", async ({ page }) => {
  await masukBerhasil(page, AKUN.penulis);
  await page.goto(`/admin/berita/${id}`);
  await ketik(page, "#title", JUDUL);
  await ketik(page, "#summary", "Ringkasan simpan otomatis.");
  await page.fill("#body", "Paragraf **tebal** dan *miring* serta [tautan](https://contoh.id/x) dan [jahat](javascript:alert(1)).");
  await expect(page.locator("#autosave-status")).toContainText("Tersimpan otomatis pukul", { timeout: 15_000 });
  await page.goto(`/admin/berita/${id}`); // muat ulang tanpa menekan Simpan
  await expect(page.locator("#title")).toHaveValue(JUDUL);
  await expect(page.locator("#body")).toHaveValue(/Paragraf \*\*tebal\*\*/);
  expect(await page.locator("#rev-h ~ ul li").count()).toBe(0);
});

test("peringatan sebelum menutup hanya muncul bila ada isian belum tersimpan", async ({ page }) => {
  await masukBerhasil(page, AKUN.penulis);
  await page.goto(`/admin/berita/${id}`);
  const dicegah = () => page.evaluate(() => { const e = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });
  expect(await dicegah()).toBe(false);
  await page.fill("#imageCaption", "belum disimpan");
  expect(await dicegah()).toBe(true);
});

test("dua tab: tab yang basi tidak menimpa perubahan tab lain", async ({ browser }) => {
  const ctx = await browser.newContext();
  const a = await ctx.newPage();
  const b = await ctx.newPage();
  await masukBerhasil(a, AKUN.penulis);
  await a.goto(`/admin/berita/${id}`);
  await b.goto(`/admin/berita/${id}`);
  await a.fill("#summary", "Ringkasan dari tab A.");
  await expect(a.locator("#autosave-status")).toContainText("Tersimpan otomatis", { timeout: 15_000 });
  await b.fill("#summary", "Ringkasan dari tab B.");
  await expect(b.locator("#autosave-status")).toContainText("diubah di tempat lain", { timeout: 15_000 });
  await a.goto(`/admin/berita/${id}`);
  await expect(a.locator("#summary")).toHaveValue("Ringkasan dari tab A.");
  await ctx.close();
});

test("pratinjau: tampilan pembaca, tebal dan miring jadi elemen, tautan berbahaya tidak jadi tautan", async ({ page }) => {
  await masukBerhasil(page, AKUN.penulis);
  await page.goto(`/admin/berita/${id}`);
  await page.fill("#body", "Paragraf **tebal** dan *miring* serta [tautan](https://contoh.id/x) dan [jahat](javascript:alert(1)).");
  const [pop] = await Promise.all([page.context().waitForEvent("page"), page.locator("#pratinjau").click()]);
  await pop.waitForLoadState();
  await expect(pop.getByText("Pratinjau.", { exact: false }).first()).toBeVisible();
  await expect(pop.locator("article h1")).toHaveText(JUDUL);
  await expect(pop.locator("article .prose strong")).toHaveText("tebal");
  await expect(pop.locator("article .prose em")).toHaveText("miring");
  const tautan = pop.locator("article .prose a");
  await expect(tautan).toHaveCount(1);
  await expect(tautan).toHaveAttribute("href", "https://contoh.id/x");
  await expect(tautan).toHaveAttribute("rel", /noopener/);
  await expect(pop.locator("article .prose")).toContainText("[jahat](javascript:alert(1))");
  // Pratinjau memicu simpan otomatis dulu, jadi isi terbaru ikut tampil tanpa menekan Simpan.
  await expect(pop.locator(".byline")).toContainText("Belum terbit");
  await pop.close();
});

test("pratinjau tertutup untuk tamu, dan berita draf tidak bocor ke publik", async ({ browser }) => {
  const tamu = await (await browser.newContext()).newPage();
  await tamu.goto(`/admin/pratinjau/${id}`);
  await expect(tamu).toHaveURL(/\/admin\/masuk/);
  await harapStatus(await tamu.goto("/berita/" + JUDUL.toLowerCase().replace(/[^a-z0-9]+/g, "-")), 404);
  await tamu.context().close();
});

test("berita terbit tidak disimpan otomatis, dan rute menolaknya", async ({ page }) => {
  await masukBerhasil(page, AKUN.penulis);
  await page.goto(`/admin/berita/${id}`);
  await page.selectOption("#categoryId", { label: "Teknologi" });
  await page.click("button[value=simpan]");
  await expect(banner(page, "ok")).toBeVisible();
  await page.click("button[value=review]");
  await expect(banner(page, "ok")).toContainText(/review/i);
  await page.locator("button[value=simpan]").first().waitFor();
  // Editor menerbitkan.
  const e = await page.context().browser()!.newContext();
  const pe = await e.newPage();
  await masukBerhasil(pe, AKUN.editor);
  await pe.goto(`/admin/berita/${id}`);
  const ambil = pe.getByRole("button", { name: "Ambil alih" });
  if (await ambil.count()) await ambil.click();
  await pe.click("button[value=terbit]");
  await expect(banner(pe, "ok")).toContainText(/terbit/i);
  await pe.goto(`/admin/berita/${id}`);
  await expect(pe.locator("#autosave-status")).toContainText("tidak disimpan otomatis");
  const status = await pe.evaluate(async (i) => {
    const r = await fetch(`/api/admin/autosave/${i}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ title: "x", summary: "x", body: "x", since: 1 }) });
    return r.status;
  }, id);
  expect(status).toBe(409);
  // Pembaca melihat tebal, miring, dan satu tautan yang aman.
  const tamu = await (await page.context().browser()!.newContext()).newPage();
  await tamu.goto(`/berita/${JUDUL.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`);
  await expect(tamu.locator("article .prose strong")).toHaveText("tebal");
  await expect(tamu.locator("article .prose a")).toHaveCount(1);
  await e.close();
});

test("rute simpan otomatis menolak tamu dan asal asing", async ({ request }) => {
  const badan = { title: "x", summary: "x", body: "x", since: 1 };
  expect((await request.post(`/api/admin/autosave/${id || 1}`, { data: badan })).status()).toBe(401);
  expect((await request.post(`/api/admin/autosave/${id || 1}`, { data: badan, headers: { origin: "https://jahat.example" } })).status()).toBe(403);
});
