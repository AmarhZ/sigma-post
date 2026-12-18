import { expect, test } from "@playwright/test";
import { AKUN, banner, masukBerhasil } from "./helpers";

test.describe.configure({ mode: "serial" });

const kode = Date.now().toString(36);
const JUDUL_RUMUS = `=2+2 uji ${kode}`;

test("editor menulis draf berjudul rumus; editor dan penulis tidak bisa mengunduh cadangan", async ({ page, request }) => {
  await masukBerhasil(page, AKUN.editor);
  await page.getByText("Tulis berita baru").first().click();
  await page.waitForURL(/\/admin\/berita\/\d+/);
  await page.fill("#title", JUDUL_RUMUS);
  await page.fill("#body", "Isi draf untuk uji ekspor.");
  await page.click("button[value=simpan]");
  await expect(banner(page, "ok")).toBeVisible();

  expect((await page.request.get("/api/admin/cadangan")).status()).toBe(403);
  expect((await page.request.get("/api/admin/cadangan?format=csv")).status()).toBe(403);
  await page.goto("/admin/cadangan");
  await expect(page).toHaveURL(/\/admin\?akses=ditolak/);
  await expect(page.locator(".admin-side").getByRole("link", { name: "Cadangan" })).toHaveCount(0);

  expect((await request.get("/api/admin/cadangan")).status(), "tanpa login").toBe(401);
});

test("redaktur mengunduh cadangan JSON tanpa rahasia akun, dengan atau tanpa revisi", async ({ page }) => {
  await masukBerhasil(page, AKUN.redaktur);
  await page.goto("/admin/cadangan");
  await expect(page.getByRole("link", { name: "Unduh cadangan" })).toBeVisible();

  const res = await page.request.get("/api/admin/cadangan");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("application/json");
  expect(res.headers()["content-disposition"]).toMatch(/attachment; filename="sigma-post-cadangan-\d{4}-\d{2}-\d{2}\.json"/);
  expect(res.headers()["cache-control"]).toBe("no-store");
  const teks = await res.text();
  const b = JSON.parse(teks);
  expect(b.format).toBe("sigma-post-cadangan");
  expect(b.version).toBe(1);
  expect(b.counts.articles).toBe(b.data.articles.length);
  expect(b.data.articles.some((a: { title: string }) => a.title === JUDUL_RUMUS)).toBe(true);
  expect(b.data.users.length).toBeGreaterThanOrEqual(3);
  expect(b.data.revisions).toEqual([]);
  for (const rahasia of ["passwordHash", "password_hash", "totpSecret", "recoveryCodes", "sessionVersion", "$2a$", "$2b$", "scrypt"]) {
    expect(teks, rahasia).not.toContain(rahasia);
  }
  expect(Object.keys(b.data.users[0]).sort()).toEqual(["active", "bio", "createdAt", "email", "id", "name", "role"]);
  expect("reports" in b.data || "auditLog" in b.data).toBe(false);

  const dgn = await (await page.request.get("/api/admin/cadangan?revisi=1")).json();
  expect(dgn.includes.revisions).toBe(true);
  expect(dgn.data.revisions.length).toBeGreaterThan(0);
});

test("daftar berita CSV: BOM, header, dan judul berawalan = tidak jadi rumus; unduhan tercatat di log audit", async ({ page }) => {
  await masukBerhasil(page, AKUN.redaktur);
  const res = await page.request.get("/api/admin/cadangan?format=csv");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("text/csv");
  const teks = await res.text();
  expect(teks.charCodeAt(0)).toBe(0xfeff);
  expect(teks.split("\r\n")[0]).toBe("﻿No,Judul,Status,Jenis,Kategori,Penulis,Liputan khusus,Terbit,Diubah,Tayang,Alamat");
  expect(teks).toContain(`'${JUDUL_RUMUS}`);
  expect(teks).not.toMatch(new RegExp(`(^|,|\\n)${JUDUL_RUMUS.replace(/[+]/g, "\\+")}`));
  expect(teks).toContain("[Contoh] Berita Nasional nomor 1");

  await page.goto("/admin/audit?jenis=sistem");
  await expect(page.getByText("Mengunduh cadangan atau ekspor data").first()).toBeVisible();
});
