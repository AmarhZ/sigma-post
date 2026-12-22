import { expect, test, type Page } from "@playwright/test";
import sharp from "sharp";
import { AKUN, banner, bukaDetails, keluar, masuk, masukBerhasil, harapStatus } from "./helpers";

// Satu alur berurutan: tiap langkah memakai berita yang dibuat langkah sebelumnya.
test.describe.configure({ mode: "serial" });

const JUDUL = `Uji alur ${Date.now().toString(36)}`;
let id = "";
let slug = "";

async function foto(w: number, h: number) {
  return sharp({ create: { width: w, height: h, channels: 3, background: { r: 90, g: 140, b: 200 } } }).jpeg().toBuffer();
}

async function bukaBerita(page: Page) {
  await page.goto(`/admin/berita/${id}`);
  await expect(page.locator("#title")).toBeVisible();
  // Penulis baru saja menutup halaman ini, jadi berita masih terkunci atas namanya selama 5 menit. Editor mengambil alih.
  const ambil = page.getByRole("button", { name: "Ambil alih" });
  if (await ambil.count()) {
    await ambil.click();
    await expect(page.locator("#title")).toBeEnabled();
  }
}

test("halaman admin tertutup untuk tamu", async ({ page }) => {
  for (const p of ["/admin", "/admin/pengguna", "/admin/jadwal", "/admin/akun"]) {
    await page.goto(p);
    await expect(page, p).toHaveURL(/\/admin\/masuk/);
  }
});

test("kata sandi salah ditolak dengan pesan yang sama untuk akun yang tidak ada", async ({ page }) => {
  await masuk(page, AKUN.penulis, "bukan-sandinya");
  const a = await banner(page, "err").innerText();
  await masuk(page, "tidak-ada@sigmapost.example", "bukan-sandinya");
  const b = await banner(page, "err").innerText();
  expect(a).toBe(b);
});

test("penulis membuat draf dengan foto", async ({ page }) => {
  await masukBerhasil(page, AKUN.penulis);
  await page.getByText("Tulis berita baru").first().click();
  await page.waitForURL(/\/admin\/berita\/\d+/);
  id = page.url().match(/berita\/(\d+)/)![1];

  await page.fill("#title", JUDUL);
  await page.fill("#summary", "Ringkasan untuk pengujian otomatis.");
  await page.fill("#body", "Paragraf satu.\n\n## Subjudul\n\nParagraf dua.\n\n- butir a\n- butir b");
  await page.selectOption("#categoryId", { label: "Teknologi" });

  // Foto tegak dari kamera: 2000x1000 dengan orientasi 6 harus jadi 1000x2000.
  const miring = await sharp({ create: { width: 2000, height: 1000, channels: 3, background: { r: 90, g: 140, b: 200 } } })
    .jpeg().withMetadata({ orientation: 6 }).toBuffer();
  await page.setInputFiles("#foto-file", { name: "kamera.jpg", mimeType: "image/jpeg", buffer: miring });
  await expect(page.getByAltText("Pratinjau foto utama")).toBeVisible();

  await page.click("button[value=simpan]");
  await expect(banner(page, "ok")).toContainText("disimpan");
  expect(await page.inputValue("#slug")).toBe(JUDUL.toLowerCase().replace(/[^a-z0-9]+/g, "-"));
  slug = await page.inputValue("#slug");
});

test("foto yang tidak valid ditolak dengan pesan jelas", async ({ page }) => {
  await masukBerhasil(page, AKUN.penulis);
  await bukaBerita(page);
  const kasus: [string, Buffer, RegExp][] = [
    ["palsu.jpg", Buffer.from("ini bukan gambar"), /bukan gambar/i],
    ["kecil.jpg", await foto(300, 200), /terlalu kecil/i],
    ["svg.svg", Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900"><script>1</script></svg>'), /tidak didukung|bukan gambar/i],
  ];
  for (const [nama, buffer, pesan] of kasus) {
    await page.setInputFiles("#foto-file", { name: nama, mimeType: "image/jpeg", buffer });
    await expect(page.locator("[role=alert]:not(#__next-route-announcer__), .banner.err, .hint.err").filter({ hasText: pesan }).first(), nama).toBeVisible();
  }
});

test("penulis tidak bisa menerbitkan atau membuka Pengguna", async ({ page }) => {
  await masukBerhasil(page, AKUN.penulis);
  await bukaBerita(page);
  await expect(page.locator("button[value=terbit]")).toHaveCount(0);
  await page.goto("/admin/pengguna");
  await expect(page).not.toHaveURL(/\/admin\/pengguna$/);
});

test("alamat foto berbahaya tidak tersimpan", async ({ page }) => {
  await masukBerhasil(page, AKUN.penulis);
  await bukaBerita(page);
  await bukaDetails(page);
  await page.fill("#foto-url", "javascript:alert(1)");
  await page.click("button[value=simpan]");
  await expect(banner(page, "err")).toContainText("http");
});

test("foto tanpa teks alternatif menahan penerbitan", async ({ page }) => {
  await masukBerhasil(page, AKUN.editor);
  await bukaBerita(page);
  await expect(page.locator("button[value=terbit]")).toBeDisabled();
  await page.fill("#imageCaption", "Keterangan foto uji.");
  await page.click("button[value=simpan]");
  await expect(banner(page, "ok")).toBeVisible();
  await expect(page.locator("button[value=terbit]")).toBeDisabled();
  await page.fill("#imageAlt", "Latar biru polos untuk pengujian.");
  // Spanduk dari simpan pertama masih tampil sampai halaman dimuat ulang, jadi tunggu jawaban simpan kedua dulu.
  const tersimpan = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/admin/berita/"));
  await page.click("button[value=simpan]");
  await tersimpan;
  // Status tombol dihitung dari berita yang tersimpan; muat ulang bila tampilan belum menyusul.
  await expect(async () => {
    await page.reload();
    await expect(page.locator("button[value=terbit]")).toBeEnabled({ timeout: 1500 });
  }).toPass({ timeout: 15_000 });
});

test("editor menerbitkan, pembaca melihat foto dengan ukuran asli dan srcset", async ({ page, browser }) => {
  await masukBerhasil(page, AKUN.editor);
  await bukaBerita(page);
  await page.click("button[value=terbit]");
  await expect(banner(page, "ok")).toContainText(/terbit/i);

  const tamu = await (await browser.newContext()).newPage();
  const r = await tamu.goto(`/berita/${slug}`);
  expect(r?.status()).toBe(200);
  const img = tamu.locator("article figure img");
  await expect(img).toHaveAttribute("width", "1000");
  await expect(img).toHaveAttribute("height", "2000");
  await expect(img).toHaveAttribute("srcset", /640w.*1600w/);
  await expect(img).toHaveAttribute("alt", /Latar biru/);
  expect(await img.evaluate((e: HTMLImageElement) => e.complete && e.naturalWidth > 0)).toBe(true);
  expect(await (await tamu.request.get("/sitemap.xml")).text()).toContain(`/berita/${slug}`);
  expect(await (await tamu.request.get("/feed.xml")).text()).toContain(`/berita/${slug}`);
  await tamu.context().close();
});

test("riwayat revisi mencatat perubahan isi", async ({ page }) => {
  await masukBerhasil(page, AKUN.editor);
  await bukaBerita(page);
  await page.fill("#body", "Paragraf satu.\n\n## Subjudul\n\nParagraf dua diubah editor.");
  await page.click("button[value=simpan]");
  await expect(banner(page, "ok")).toBeVisible();
  expect(await page.locator("#rev-h ~ ul li").count()).toBeGreaterThanOrEqual(2);
});

test("hanya redaktur yang bisa menghapus, dan perlu centang konfirmasi", async ({ page, browser }) => {
  await masukBerhasil(page, AKUN.editor);
  await bukaBerita(page);
  await expect(page.getByRole("button", { name: "Hapus berita ini" })).toHaveCount(0);
  await keluar(page);

  await masukBerhasil(page, AKUN.redaktur);
  await bukaBerita(page);
  await page.getByRole("button", { name: "Hapus berita ini" }).click();
  await expect(page).toHaveURL(new RegExp(`/admin/berita/${id}`)); // dicegah oleh kotak centang wajib
  await page.check("#confirm-del");
  await page.getByRole("button", { name: "Hapus berita ini" }).click();
  await expect(page).not.toHaveURL(new RegExp(`/admin/berita/${id}$`));

  const tamu = await (await browser.newContext()).newPage();
  await harapStatus(await tamu.goto(`/berita/${slug}`), 404);
  await tamu.context().close();
});
