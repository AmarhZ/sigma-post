import { expect, test } from "@playwright/test";
import { harapStatus } from "./helpers";

test("beranda memuat berita utama, kategori, dan tidak ada galat", async ({ page }) => {
  const galat: string[] = [];
  page.on("pageerror", (e) => galat.push(e.message));
  await page.goto("/");
  await expect(page.locator("h1").first()).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Kategori" })).toBeVisible();
  expect(await page.locator("a[href^='/berita/']").count()).toBeGreaterThan(3);
  expect(galat).toEqual([]);
});

test("membuka berita: judul, penulis, data terstruktur, tautan kanonis", async ({ page }) => {
  await page.goto("/");
  await page.locator("a[href^='/berita/']").first().click();
  await expect(page).toHaveURL(/\/berita\/.+/);
  await expect(page.locator("article h1")).toBeVisible();
  await expect(page.locator(".byline")).toContainText("menit baca");
  const ld = JSON.parse((await page.locator("script[type='application/ld+json']").first().textContent()) ?? "{}");
  expect(ld["@type"]).toMatch(/NewsArticle/);
  expect(ld.headline).toBeTruthy();
  await expect(page.locator("link[rel=canonical]")).toHaveAttribute("href", /\/berita\//);
});

test("berita yang tidak ada menampilkan 404 yang rapi", async ({ page }) => {
  const r = await page.goto("/berita/tidak-pernah-ada");
  await harapStatus(r, 404);
  await expect(page.locator("main")).toBeVisible();
  await expect(page.getByRole("link", { name: /beranda/i }).first()).toBeVisible();
});

test("kategori yang tidak ada juga 404", async ({ page }) => {
  await harapStatus(await page.goto("/kategori/tidak-ada"), 404);
});

test("halaman Terkini dan satu kategori terbuka", async ({ page }) => {
  expect((await page.goto("/terkini"))?.status()).toBe(200);
  await page.goto("/");
  await page.getByRole("navigation", { name: "Kategori" }).locator("a[href^='/kategori/']").first().click();
  await expect(page).toHaveURL(/\/kategori\//);
  await expect(page.locator("h1")).toBeVisible();
});

test("pencarian: kata kosong, ada hasil, tanpa hasil, dan tidak diindeks", async ({ page }) => {
  await page.goto("/cari");
  await expect(page.getByText("Ketik kata kunci untuk mulai mencari")).toBeVisible();
  await page.goto("/cari?q=Contoh");
  await expect(page.locator("a[href^='/berita/']").first()).toBeVisible();
  await page.goto("/cari?q=zzzxqjkw");
  await expect(page.getByText(/Tidak ada berita yang cocok/)).toBeVisible();
  await expect(page.locator("meta[name=robots]")).toHaveAttribute("content", /noindex/);
});

test("pencarian tahan masukan aneh (karakter regex dan SQL)", async ({ page }) => {
  for (const q of ["(((", "%", "'; drop table articles;--", "a".repeat(500)]) {
    const r = await page.goto("/cari?q=" + encodeURIComponent(q));
    expect(r?.status(), q).toBe(200);
  }
});

test("mode gelap bertahan setelah muat ulang", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Mode gelap" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test.describe("layar ponsel 375px", () => {
  test.use({ viewport: { width: 375, height: 800 } });
  for (const path of ["/", "/terkini", "/cari?q=Contoh", "/admin/masuk"]) {
    test(`${path} tidak melebar ke samping`, async ({ page }) => {
      await page.goto(path);
      const lebih = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(lebih).toBeLessThanOrEqual(0);
    });
  }
});

test("robots, sitemap, dan RSS tersedia dan konsisten", async ({ request }) => {
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toMatch(/Disallow: \/admin/);
  const peta = await (await request.get("/sitemap.xml")).text();
  const alamat = [...peta.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  expect(alamat.length).toBeGreaterThan(10);
  expect(alamat.some((a) => /\/admin/.test(a))).toBe(false);
  const rss = await request.get("/feed.xml");
  expect(rss.headers()["content-type"]).toMatch(/rss\+xml/);
  const xml = await rss.text();
  expect((xml.match(/<item>/g) ?? []).length).toBe((xml.match(/<\/item>/g) ?? []).length);
  expect(xml).toContain("<language>id</language>");
});

test("API: penghitung tayang menolak id sembarang, cron menolak tanpa rahasia", async ({ request }) => {
  expect((await request.post("/api/view/abc")).status()).toBeGreaterThanOrEqual(400);
  expect((await request.get("/api/cron/publish")).status()).toBe(401);
});
