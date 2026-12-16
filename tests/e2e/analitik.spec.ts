import { expect, test, type Browser } from "@playwright/test";
import { AKUN, masukBerhasil } from "./helpers";

test.describe.configure({ mode: "serial" });

// Browser nyata (bukan HeadlessChrome) supaya tidak disaring sebagai robot.
const CHROME = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
let slug = "";

async function hariIni(browser: Browser): Promise<number> {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await masukBerhasil(page, AKUN.editor);
  await page.goto("/admin/analitik?rentang=7");
  const n = await page.locator(".stat").filter({ hasText: "Hari ini" }).locator(".stat-n").innerText();
  await ctx.close();
  return Number(n.replace(/\./g, ""));
}

async function baca(browser: Browser, opsi: { userAgent: string; referer?: string }) {
  const ctx = await browser.newContext({ userAgent: opsi.userAgent });
  const page = await ctx.newPage();
  const ping = page.waitForResponse((r) => r.url().includes("/api/view/") && r.request().method() === "POST");
  await page.goto(`/berita/${slug}`, opsi.referer ? { referer: opsi.referer } : undefined);
  const res = await ping;
  expect(res.status()).toBe(204);
  await ctx.close();
}

test("kunjungan tercatat per sumber, robot tidak dihitung", async ({ browser, request }) => {
  const peta = await (await request.get("/sitemap.xml")).text();
  slug = peta.match(/\/berita\/([a-z0-9-]+)</)![1];

  const sebelum = await hariIni(browser);
  await baca(browser, { userAgent: CHROME, referer: "https://www.google.com/search?q=sigma" });
  await baca(browser, { userAgent: CHROME, referer: "https://l.facebook.com/l.php?u=x" });
  await baca(browser, { userAgent: CHROME });
  await baca(browser, { userAgent: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)", referer: "https://www.google.com/" });
  expect(await hariIni(browser)).toBe(sebelum + 3);

  // Yang dikirim ke server hanya nama host, tidak pernah jalur atau parameter perujuk.
  const r = await request.post(`/api/view/1?r=${encodeURIComponent("evil.example/jalur?x=1")}`, { headers: { "user-agent": CHROME } });
  expect(r.status()).toBe(204);
  expect((await request.post("/api/view/abc", { headers: { "user-agent": CHROME } })).status()).toBe(400);
});

test("halaman analitik: ringkasan, grafik, tabel, sumber, kategori, dan rentang waktu", async ({ page }) => {
  await masukBerhasil(page, AKUN.editor);
  await page.getByRole("link", { name: "Analitik" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Analitik pembaca" })).toBeVisible();
  await expect(page.locator("a[aria-current=true]", { hasText: "30 hari" })).toBeVisible();

  await expect(page.locator(".stat")).toHaveCount(4);
  await expect(page.locator(".chart")).toBeVisible();
  await expect(page.locator(".hbar-label", { hasText: "Mesin pencari" })).toBeVisible();
  await expect(page.locator(".hbar-label", { hasText: "Media sosial dan pesan" })).toBeVisible();
  await expect(page.locator(".hbar-label", { hasText: "Langsung atau tidak diketahui" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Menurut kategori" })).toBeVisible();
  await expect(page.locator(".audit-table a[href^='/berita/']").first()).toBeVisible();

  // Tooltip lewat sorotan tetikus dan lewat papan ketik.
  await page.locator(".chart rect").last().hover();
  await expect(page.locator(".chart-tip")).toContainText("kunjungan");
  await page.mouse.move(0, 0);
  await page.locator(".chart").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator(".chart-tip")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".chart-tip")).toBeHidden();

  // Tabel pengganti grafik memuat jumlah hari yang sama.
  await page.getByText("Lihat data per hari sebagai tabel").click();
  await expect(page.locator(".chart-table tbody tr")).toHaveCount(30);

  await page.getByRole("link", { name: "7 hari" }).click();
  await expect(page).toHaveURL(/rentang=7/);
  await page.getByText("Lihat data per hari sebagai tabel").click();
  await expect(page.locator(".chart-table tbody tr")).toHaveCount(7);
  await page.goto("/admin/analitik?rentang=999");
  await expect(page.locator("a[aria-current=true]", { hasText: "30 hari" })).toBeVisible();
});

test("halaman analitik muat di ponsel tanpa meluber", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } });
  const page = await ctx.newPage();
  await masukBerhasil(page, AKUN.editor);
  await page.goto("/admin/analitik");
  await expect(page.locator(".chart")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)).toBe(false);
  await ctx.close();
});

test("penulis tidak melihat menu maupun halaman analitik", async ({ page }) => {
  await masukBerhasil(page, AKUN.penulis);
  await expect(page.getByRole("link", { name: "Analitik" })).toHaveCount(0);
  await page.goto("/admin/analitik");
  await expect(page.getByRole("heading", { name: "Analitik pembaca" })).toHaveCount(0);
});
