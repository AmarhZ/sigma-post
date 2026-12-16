import { createServer, type Server } from "node:http";
import { expect, test } from "@playwright/test";
import { AKUN, banner, masukBerhasil } from "./helpers";

test.describe.configure({ mode: "serial" });

const ORIGIN = "http://localhost:3100";
const kode = Date.now().toString(36);
const diterima: string[] = [];
let hook: Server;

test.beforeAll(async () => {
  hook = createServer((req, res) => {
    let b = "";
    req.on("data", (c) => (b += c));
    req.on("end", () => {
      diterima.push(b);
      res.statusCode = 200;
      res.end("ok");
    });
  });
  await new Promise<void>((r) => hook.listen(3199, "127.0.0.1", r));
});
test.afterAll(() => new Promise<void>((r) => hook.close(() => r())));

test("galat server tercatat, dikelompokkan, dibersihkan dari data pribadi, dan memicu satu peringatan", async ({ request, page }) => {
  for (let i = 0; i < 3; i++) expect((await request.get("/api/uji-galat")).status()).toBe(500);

  await masukBerhasil(page, AKUN.redaktur);
  await page.goto("/admin/status");
  const baris = page.locator(".reports li").filter({ hasText: "Galat uji kesengajaan nomor" });
  await expect(baris).toHaveCount(1);
  await expect(baris.getByText("Server", { exact: true })).toBeVisible();
  await expect(baris).toContainText("3x");
  await expect(baris).not.toContainText("user@contoh.id");
  await expect(baris).not.toContainText("rahasia");
  await expect(baris).toContainText("[email]");
  await expect(page.locator(".admin-side").getByRole("link", { name: /Status/ })).toHaveAccessibleName(/galat baru/);

  await expect.poll(() => diterima.length, { timeout: 5000 }).toBe(1);
  const isi = JSON.parse(diterima[0]);
  expect(isi.text).toContain("/admin/status");
  expect(diterima[0]).not.toContain("rahasia");
  expect(diterima[0]).not.toContain("user@contoh.id");
});

test("menandai selesai memindahkan galat; muncul lagi membukanya kembali", async ({ request, page }) => {
  await masukBerhasil(page, AKUN.redaktur);
  await page.goto("/admin/status");
  const baris = page.locator(".reports li").filter({ hasText: "Galat uji kesengajaan nomor" });
  await baris.getByRole("button", { name: "Tandai selesai" }).click();
  await expect(banner(page, "ok")).toContainText("selesai");
  await expect(page.locator(".reports li").filter({ hasText: "Galat uji kesengajaan nomor" })).toHaveCount(0);
  await page.goto("/admin/status?status=selesai");
  await expect(page.locator(".reports li").filter({ hasText: "Galat uji kesengajaan nomor" })).toHaveCount(1);

  expect((await request.get("/api/uji-galat")).status()).toBe(500);
  await page.goto("/admin/status");
  const lagi = page.locator(".reports li").filter({ hasText: "Galat uji kesengajaan nomor" });
  await expect(lagi).toContainText("4x");
  await page.waitForTimeout(500);
  expect(diterima.length, "tidak ada peringatan kedua dalam 24 jam").toBe(1);

  await page.goto("/admin/audit?jenis=sistem");
  await expect(page.getByText("Menandai galat sudah ditangani").first()).toBeVisible();
});

test("galat browser dilaporkan, kebisingan disaring, dan isi laporan dibatasi", async ({ browser, request, page }) => {
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await p.goto("/");
  const kirim = p.waitForResponse((r) => r.url().includes("/api/galat"));
  await p.evaluate((k) => {
    setTimeout(() => {
      throw new Error(`Galat browser uji ${k} di halaman`);
    }, 0);
  }, kode);
  expect((await kirim).status()).toBe(204);
  await ctx.close();

  const h = { origin: ORIGIN, "x-forwarded-for": "203.0.113.77" };
  expect((await request.post("/api/galat", { data: { message: "ResizeObserver loop completed with undelivered notifications." }, headers: h })).status()).toBe(204);
  expect((await request.post("/api/galat", { data: { message: "Script error." }, headers: h })).status()).toBe(204);
  expect((await request.post("/api/galat", { data: { message: "x" }, headers: { "x-forwarded-for": "203.0.113.77" } })).status(), "tanpa Origin").toBe(403);
  expect((await request.post("/api/galat", { data: { message: "x".repeat(20000) }, headers: h })).status()).toBe(413);
  expect((await request.post("/api/galat", { data: "bukan json", headers: { ...h, "content-type": "application/json" } })).status()).toBe(204);

  await masukBerhasil(page, AKUN.redaktur);
  await page.goto("/admin/status");
  const baris = page.locator(".reports li").filter({ hasText: "Galat browser uji" });
  await expect(baris).toHaveCount(1);
  await expect(baris.getByText("Browser", { exact: true })).toBeVisible();
  await expect(page.locator(".reports li").filter({ hasText: /ResizeObserver|Script error/ })).toHaveCount(0);
});

test("batas laju: laporan browser berlebih dari satu alamat dibuang diam-diam", async ({ request, page }) => {
  const h = { origin: ORIGIN, "x-forwarded-for": "203.0.113.88" };
  for (let i = 0; i < 25; i++) expect((await request.post("/api/galat", { data: { message: `Banjir galat uji ${kode} nomor huruf${"abcdefghijklmnopqrstuvwxy"[i]}` }, headers: h })).status()).toBe(204);
  await masukBerhasil(page, AKUN.redaktur);
  await page.goto("/admin/status");
  const n = await page.locator(".reports li").filter({ hasText: "Banjir galat uji" }).count();
  expect(n).toBeGreaterThan(0);
  expect(n).toBeLessThanOrEqual(20);
});

test("hanya redaktur yang membuka Status; health tetap 200", async ({ page, request }) => {
  await masukBerhasil(page, AKUN.editor);
  await page.goto("/admin/status");
  await expect(page).toHaveURL(/\/admin\?akses=ditolak/);
  await expect(page.locator(".admin-side").getByRole("link", { name: /^Status/ })).toHaveCount(0);

  const res = await request.get("/api/health");
  expect(res.status()).toBe(200);
  expect(await res.json()).toEqual({ ok: true });

  const r = await (await request.get("/api/uji-galat")).text();
  expect(r).not.toContain("rahasia");
});

test("halaman Status menampilkan pemeriksaan tanpa membocorkan rahasia", async ({ page }) => {
  await masukBerhasil(page, AKUN.redaktur);
  await page.goto("/admin/status");
  await expect(page.getByRole("heading", { name: "Pemeriksaan" })).toBeVisible();
  await expect(page.locator(".checks li").filter({ hasText: "Database" })).toContainText("Baik");
  await expect(page.locator(".checks li").filter({ hasText: "Peringatan galat" })).toContainText("Baik");
  const html = await page.content();
  for (const s of ["rahasia-cron-uji", "test-secret-0123456789abcdef"]) expect(html).not.toContain(s);
  await expect(page.getByText("/api/health").first()).toBeVisible();
});
