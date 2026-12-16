import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { AKUN, banner, keluar, masukBerhasil } from "./helpers";

test.describe.configure({ mode: "serial" });

const kode = Date.now().toString(36);

async function foto(warna: number) {
  return sharp({ create: { width: 900, height: 600, channels: 3, background: { r: warna, g: 140, b: 200 } } }).jpeg().toBuffer();
}

/** Mengumpulkan pelanggaran CSP (event di halaman dan pesan konsol). */
async function pantauCsp(page: Page): Promise<string[]> {
  const found: string[] = [];
  page.on("console", (m) => {
    if (/content security policy/i.test(m.text())) found.push(m.text());
  });
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => {
      console.error(`Content Security Policy: ${e.violatedDirective} ${e.blockedURI}`);
    });
  });
  return found;
}

test("header: CSP di semua halaman, cache hanya di halaman pembaca", async ({ request }) => {
  for (const path of ["/", "/terkini", "/koreksi", "/kategori/teknologi", "/sitemap.xml"]) {
    const r = await request.get(path);
    expect(r.headers()["cache-control"], path).toContain("s-maxage=60");
    const csp = r.headers()["content-security-policy"];
    expect(csp, path).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).not.toContain("unsafe-eval");
  }
  for (const path of ["/admin/masuk", "/api/health"]) {
    const r = await request.get(path);
    expect(r.headers()["cache-control"], path).toMatch(/no-store|no-cache/);
    expect(r.headers()["cache-control"]).not.toContain("s-maxage");
  }
});

test("CSP tidak merusak halaman pembaca, ruang redaksi, dan unggah foto", async ({ page }) => {
  const pelanggaran = await pantauCsp(page);
  await page.goto("/");
  await expect(page.locator("h1").first()).toBeAttached();
  await page.goto("/terkini");
  const tautan = page.locator("a[href^='/berita/']").first();
  await expect(tautan).toBeVisible();
  await tautan.click();
  await expect(page.locator("article h1, h1").first()).toBeVisible();
  // Tombol tema memakai skrip dan penyimpanan lokal.
  await page.goto("/");

  await masukBerhasil(page, AKUN.penulis);
  await page.getByText("Tulis berita baru").first().click();
  await page.waitForURL(/\/admin\/berita\/\d+/);
  await page.fill("#title", `Uji CSP ${kode}`);
  await page.fill("#body", "Isi **tebal** dan *miring*.");
  await page.setInputFiles("#foto-file", { name: "csp.jpg", mimeType: "image/jpeg", buffer: await foto(10) });
  await expect(page.getByAltText("Pratinjau foto utama")).toBeVisible();
  await expect(page.getByAltText("Pratinjau foto utama")).toHaveJSProperty("complete", true);
  expect(await page.getByAltText("Pratinjau foto utama").evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Tebal" }).first().click();
  await keluar(page);
  expect(pelanggaran, pelanggaran.join("\n")).toEqual([]);
});

test("foto yatim dibersihkan oleh cron, foto yang dipakai dan yang masih baru dibiarkan", async ({ page, request }) => {
  const cron = (secret?: string) => request.get("/api/cron/publish", { headers: secret ? { authorization: `Bearer ${secret}` } : {} });
  expect((await cron()).status()).toBe(401);
  expect((await cron("salah")).status()).toBe(401);

  await masukBerhasil(page, AKUN.penulis);
  await page.getByText("Tulis berita baru").first().click();
  await page.waitForURL(/\/admin\/berita\/\d+/);
  await page.fill("#title", `Uji yatim ${kode}`);
  await page.fill("#summary", "Ringkasan uji pembersihan foto.");
  await page.fill("#body", "Isi uji.");
  await page.selectOption("#categoryId", { label: "Teknologi" });

  const urlFoto = async () => page.getByAltText("Pratinjau foto utama").getAttribute("src");

  // Foto A disimpan, lalu diganti foto B dan disimpan: A menjadi yatim.
  await page.setInputFiles("#foto-file", { name: "a.jpg", mimeType: "image/jpeg", buffer: await foto(20) });
  await expect(page.getByText("Foto terunggah")).toBeVisible();
  const a = await urlFoto();
  await page.click("button[value=simpan]");
  await expect(banner(page, "ok")).toBeVisible();

  await page.setInputFiles("#foto-file", { name: "b.jpg", mimeType: "image/jpeg", buffer: await foto(60) });
  await expect(page.getByText("Foto terunggah")).toBeVisible();
  await page.click("button[value=simpan]");
  await expect(banner(page, "ok")).toBeVisible();
  await expect(page.getByAltText("Pratinjau foto utama")).toBeVisible();
  const b = await urlFoto();
  expect(b).not.toBe(a);

  // Foto C diunggah lewat API dan tidak pernah disimpan ke berita mana pun.
  const c = await page.request.post("/api/admin/foto", { multipart: { foto: { name: "c.jpg", mimeType: "image/jpeg", buffer: await foto(100) } } });
  expect(c.status()).toBe(200);
  const cUrl = (await c.json()).url as string;

  for (const u of [a!, b!, cUrl]) expect((await request.get(u)).status(), u).toBe(200);

  const hasil = await cron("rahasia-cron-uji");
  expect(hasil.status()).toBe(200);
  const j = await hasil.json();
  expect(j.photos.deleted).toBeGreaterThanOrEqual(2);

  expect((await request.get(a!)).status(), "foto lama yang diganti").toBe(404);
  expect((await request.get(cUrl)).status(), "unggahan yang tidak disimpan").toBe(404);
  expect((await request.get(b!)).status(), "foto yang dipakai berita").toBe(200);

  // Berita tetap utuh setelah pembersihan.
  await page.reload();
  expect(await urlFoto()).toBe(b);
  await keluar(page);
});

test("kartu berbagi: berita tanpa foto memakai /og/[slug], berupa PNG 1200x630", async ({ request }) => {
  const peta = await (await request.get("/sitemap.xml")).text();
  const slug = peta.match(/\/berita\/([a-z0-9-]+)</)![1];
  const html = await (await request.get(`/berita/${slug}`)).text();
  expect(html).toMatch(new RegExp(`property="og:image" content="[^"]*/og/${slug}"`));
  expect(html).toContain('name="twitter:card" content="summary_large_image"');

  const r = await request.get(`/og/${slug}`);
  expect(r.status()).toBe(200);
  expect(r.headers()["content-type"]).toBe("image/png");
  expect(r.headers()["cache-control"]).toContain("s-maxage");
  const png = await r.body();
  expect(png.subarray(1, 4).toString()).toBe("PNG");
  expect(png.readUInt32BE(16)).toBe(1200);
  expect(png.readUInt32BE(20)).toBe(630);

  expect((await request.get("/og/tidak-ada-berita-ini")).status()).toBe(404);
});
