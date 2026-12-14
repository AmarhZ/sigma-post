import { expect, test } from "@playwright/test";
import { totpAt } from "../../src/lib/totp";
import { AKUN, PASSWORD, banner, keluar, masuk, masukBerhasil } from "./helpers";

test.describe.configure({ mode: "serial" });

test("unggah foto tanpa login dan dari situs lain ditolak", async ({ request }) => {
  const kosong = await request.post("/api/admin/foto", { multipart: { foto: { name: "a.jpg", mimeType: "image/jpeg", buffer: Buffer.from("x") } } });
  expect(kosong.status()).toBe(401);
  const asing = await request.post("/api/admin/foto", {
    headers: { origin: "https://situs-jahat.example" },
    multipart: { foto: { name: "a.jpg", mimeType: "image/jpeg", buffer: Buffer.from("x") } },
  });
  expect(asing.status()).toBe(403);
});

test("percobaan masuk dibatasi per akun, akun lain tidak terkena", async ({ page }) => {
  const sasaran = "korban-uji@sigmapost.example";
  for (let i = 0; i < 5; i++) await masuk(page, sasaran, "salah-" + i);
  await masuk(page, sasaran, "salah-lagi");
  await expect(banner(page, "err")).toContainText("Terlalu banyak");
  await masuk(page, AKUN.editor); // akun lain di alamat IP yang sama tetap bisa masuk
  await expect(page).toHaveURL(/\/admin$/);
});

test("ganti kata sandi mencabut sesi di perangkat lain", async ({ browser }) => {
  const a = await (await browser.newContext()).newPage();
  const b = await (await browser.newContext()).newPage();
  await masukBerhasil(a, AKUN.penulis);
  await masukBerhasil(b, AKUN.penulis);
  const baru = "sandi-baru-" + Date.now();
  await a.goto("/admin/akun");
  await a.fill("#pw-cur", PASSWORD);
  await a.fill("#pw-new", baru);
  await a.fill("#pw-again", baru);
  await a.getByRole("button", { name: "Ganti kata sandi" }).click();
  await expect(banner(a, "ok")).toContainText("diganti");
  await a.goto("/admin");
  await expect(a).toHaveURL(/\/admin$/); // sesi yang dipakai mengganti tetap masuk
  await b.goto("/admin");
  await expect(b).toHaveURL(/\/admin\/masuk/); // sesi lain dicabut
  // kembalikan agar uji lain tidak terpengaruh
  await a.goto("/admin/akun");
  await a.fill("#pw-cur", baru);
  await a.fill("#pw-new", PASSWORD);
  await a.fill("#pw-again", PASSWORD);
  await a.getByRole("button", { name: "Ganti kata sandi" }).click();
  await expect(banner(a, "ok")).toBeVisible();
});

test("verifikasi dua langkah: aktifkan, masuk dengan kode, kode bekas ditolak, kode pemulihan sekali pakai", async ({ browser }) => {
  const ctx = await browser.newContext();
  const p = await ctx.newPage();
  await masukBerhasil(p, AKUN.redaktur);
  await p.goto("/admin/akun");
  await p.getByRole("button", { name: "Mulai aktifkan" }).click();
  await expect(p.locator("[aria-label='Kode QR untuk aplikasi autentikator'] svg")).toBeVisible();
  const rahasia = (await p.locator("p[style*='monospace']").first().innerText()).trim();
  expect(rahasia).toMatch(/^[A-Z2-7]{32}$/);

  await p.fill("#kode", "000000");
  await p.getByRole("button", { name: "Aktifkan", exact: true }).click();
  await expect(banner(p, "err")).toContainText("Kode salah");

  await p.fill("#kode", totpAt(rahasia));
  await p.getByRole("button", { name: "Aktifkan", exact: true }).click();
  await expect(p.locator("#rc-h")).toBeVisible();
  const kode = await p.locator("#rc-h ~ ul li").allInnerTexts();
  expect(kode).toHaveLength(8);
  await expect(p.locator("[aria-label='Kode QR untuk aplikasi autentikator']")).toHaveCount(0);
  await p.getByRole("button", { name: /Selesai, saya sudah menyimpan kode/ }).click();
  await keluar(p);

  // Masuk kini meminta kode. Kode yang sama dengan yang dipakai aktivasi tidak boleh dipakai ulang.
  await masuk(p, AKUN.redaktur);
  await expect(p.locator("#kode")).toBeVisible();
  await p.fill("#kode", totpAt(rahasia, Date.now() - 30_000));
  await p.getByRole("button", { name: /Masuk|Verifikasi|Lanjut/ }).first().click();
  await expect(p.locator(".banner.err").first()).toBeVisible();
  await p.fill("#kode", totpAt(rahasia, Date.now() + 30_000));
  await p.getByRole("button", { name: /Masuk|Verifikasi|Lanjut/ }).first().click();
  await expect(p).toHaveURL(/\/admin$/);
  await keluar(p);

  // Kode pemulihan: berlaku sekali.
  await masuk(p, AKUN.redaktur);
  await p.fill("#kode", kode[0]);
  await p.getByRole("button", { name: /Masuk|Verifikasi|Lanjut/ }).first().click();
  await expect(p).toHaveURL(/\/admin$/);
  await keluar(p);
  await masuk(p, AKUN.redaktur);
  await p.fill("#kode", kode[0]);
  await p.getByRole("button", { name: /Masuk|Verifikasi|Lanjut/ }).first().click();
  await expect(p).not.toHaveURL(/\/admin$/);
  await ctx.close();
});
