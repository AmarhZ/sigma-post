import { expect, test, type APIRequestContext } from "@playwright/test";
import { AKUN, banner, keluar, masukBerhasil } from "./helpers";

test.describe.configure({ mode: "serial" });

const kode = Date.now().toString(36);
const ORIGIN = "http://localhost:3100";
// Setiap uji memakai "alamat IP" sendiri lewat header, supaya batas laju satu uji tidak mengenai uji lain.
const ip = (n: number) => ({ "x-forwarded-for": `203.0.113.${n}` });
const sah = { kind: "fakta", message: `Angka pada paragraf kedua keliru ${kode}.`, contact: "" };

const kirim = (request: APIRequestContext, body: Record<string, unknown>, headers: Record<string, string>) =>
  request.post("/api/laporan", { data: body, headers: { origin: ORIGIN, ...headers } });

test("API: asal permintaan, bentuk, dan isi diperiksa", async ({ request }) => {
  const h = ip(10);
  expect((await request.post("/api/laporan", { data: { articleId: 1, ...sah }, headers: h })).status(), "tanpa Origin").toBe(403);
  expect((await request.post("/api/laporan", { data: { articleId: 1, ...sah }, headers: { ...h, origin: "https://evil.example" } })).status(), "Origin asing").toBe(403);
  expect((await request.post("/api/laporan", { data: "bukan json", headers: { ...h, origin: ORIGIN, "content-type": "application/json" } })).status()).toBe(400);
  expect((await kirim(request, [] as never, h)).status(), "larik").toBe(400);
  expect((await kirim(request, { articleId: "abc", ...sah }, h)).status()).toBe(404);
  expect((await kirim(request, { articleId: 999999, ...sah }, h)).status(), "berita tidak ada").toBe(404);
  expect((await kirim(request, { articleId: 1, ...sah, kind: "x" }, h)).status()).toBe(422);
  expect((await kirim(request, { articleId: 1, ...sah, message: "pendek" }, h)).status()).toBe(422);
  expect((await kirim(request, { articleId: 1, ...sah, contact: "a@b.id?bcc=x@y.id" }, h)).status()).toBe(422);
  const besar = await request.post("/api/laporan", { data: { articleId: 1, ...sah, message: "x".repeat(20000) }, headers: { ...h, origin: ORIGIN } });
  expect(besar.status(), "terlalu besar").toBe(413);
});

test("pembaca melapor lewat formulir di berita, dan laporan masuk ke kotak masuk redaksi", async ({ browser, request }) => {
  const peta = await (await request.get("/sitemap.xml")).text();
  const slug = peta.match(/\/berita\/([a-z0-9-]+)</)![1];

  const ctx = await browser.newContext({ extraHTTPHeaders: ip(11) });
  const tamu = await ctx.newPage();
  await tamu.goto(`/berita/${slug}`);
  await tamu.getByText("Menemukan kesalahan? Laporkan ke redaksi").click();
  await tamu.getByRole("button", { name: "Kirim laporan" }).click();
  await expect(tamu.locator(".report .banner.err")).toContainText("Pilih jenis kesalahan");
  await tamu.selectOption("#lap-jenis", "fakta");
  await tamu.fill("#lap-pesan", `Tahun terbit tertulis keliru ${kode}.`);
  await tamu.fill("#lap-kontak", "pembaca@contoh.id");
  await tamu.getByRole("button", { name: "Kirim laporan" }).click();
  await expect(tamu.getByRole("status").filter({ hasText: "Terima kasih" })).toBeVisible();
  await ctx.close();

  const page = await (await browser.newContext()).newPage();
  await masukBerhasil(page, AKUN.editor);
  await expect(page.getByRole("link", { name: /Laporan pembaca/ })).toBeVisible();
  await expect(page.locator(".count[aria-label*='laporan baru']")).toBeVisible();
  await page.getByRole("link", { name: /Laporan pembaca/ }).click();
  const item = page.locator(".reports li", { hasText: `Tahun terbit tertulis keliru ${kode}` });
  await expect(item).toBeVisible();
  await expect(item).toContainText("Fakta atau angka yang keliru");
  await expect(item.getByRole("link", { name: "pembaca@contoh.id" })).toHaveAttribute("href", "mailto:pembaca@contoh.id");
  await expect(item.getByRole("link", { name: "Buka di editor" })).toHaveAttribute("href", /\/admin\/berita\/\d+/);

  await item.getByRole("button", { name: "Sudah ditindaklanjuti" }).click();
  await expect(banner(page, "ok")).toContainText("ditindaklanjuti");
  await expect(page.locator(".reports li", { hasText: `keliru ${kode}` })).toHaveCount(0);
  await page.getByRole("link", { name: /Sudah ditindaklanjuti \(/ }).click();
  const selesai = page.locator(".reports li", { hasText: `Tahun terbit tertulis keliru ${kode}` });
  await expect(selesai).toContainText("Ditindaklanjuti oleh Editor");
  await expect(selesai.getByRole("button")).toHaveCount(0);
});

test("laporan ditolak tercatat, dan hanya bisa ditangani sekali", async ({ browser, request }) => {
  const peta = await (await request.get("/sitemap.xml")).text();
  const slug = peta.match(/\/berita\/([a-z0-9-]+)</g)![1].replace(/.*berita\//, "").replace("<", "");
  const ctx = await browser.newContext({ extraHTTPHeaders: ip(12) });
  const tamu = await ctx.newPage();
  await tamu.goto(`/berita/${slug}`);
  await tamu.getByText("Menemukan kesalahan? Laporkan ke redaksi").click();
  await tamu.selectOption("#lap-jenis", "ketik");
  await tamu.fill("#lap-pesan", `Saya kira ini salah ketik padahal tidak ${kode}.`);
  await tamu.getByRole("button", { name: "Kirim laporan" }).click();
  await expect(tamu.getByText("Terima kasih")).toBeVisible();
  await ctx.close();

  const a = await (await browser.newContext()).newPage();
  const b = await (await browser.newContext()).newPage();
  await masukBerhasil(a, AKUN.redaktur);
  await masukBerhasil(b, AKUN.editor);
  await a.goto("/admin/laporan");
  await b.goto("/admin/laporan");
  const itemB = b.locator(".reports li", { hasText: `padahal tidak ${kode}` });
  await a.locator(".reports li", { hasText: `padahal tidak ${kode}` }).getByRole("button", { name: "Tolak" }).click();
  await expect(banner(a, "ok")).toContainText("ditolak");
  // Editor kedua masih melihat laporan itu di halaman lamanya; menanganinya lagi harus ditolak dengan pesan jelas.
  await itemB.getByRole("button", { name: "Sudah ditindaklanjuti" }).click();
  await expect(banner(b, "err")).toContainText("sudah ditangani orang lain");

  await a.goto("/admin/audit?jenis=artikel");
  await expect(a.getByText("Menolak laporan pembaca").first()).toBeVisible();
  await keluar(a);
});

test("jebakan bot tidak menyimpan, dan batas laju per alamat bekerja", async ({ request, browser }) => {
  const h = ip(13);
  // Jebakan terisi: dianggap berhasil, tetapi tidak membuat laporan dan tidak memakan jatah.
  for (let i = 0; i < 5; i++) expect((await kirim(request, { articleId: 1, ...sah, website: "http://spam.example" }, h)).status()).toBe(201);

  // Tiga laporan sah dari satu alamat lolos (201) atau berita tidak ada (404). Yang keempat pasti dibatasi.
  const status: number[] = [];
  for (let i = 0; i < 4; i++) status.push((await kirim(request, { articleId: 999999 - i, ...sah }, h)).status());
  expect(status.slice(0, 3).every((s) => s === 404 || s === 201)).toBe(true);
  expect(status[3]).toBe(429);

  // Alamat lain tidak ikut terblokir.
  expect((await kirim(request, { articleId: 999999, ...sah }, ip(14))).status()).toBe(404);

  // Tidak ada kebocoran: kotak masuk tidak memuat pesan dari jebakan.
  const page = await (await browser.newContext()).newPage();
  await masukBerhasil(page, AKUN.editor);
  await page.goto("/admin/laporan");
  await expect(page.getByText("spam.example")).toHaveCount(0);
});

test("penulis tidak melihat menu maupun kotak masuk laporan", async ({ page }) => {
  await masukBerhasil(page, AKUN.penulis);
  await expect(page.getByRole("link", { name: /Laporan pembaca/ })).toHaveCount(0);
  await page.goto("/admin/laporan");
  await expect(page.getByRole("heading", { name: "Laporan pembaca" })).toHaveCount(0);
});
