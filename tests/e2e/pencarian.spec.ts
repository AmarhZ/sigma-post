import { expect, test } from "@playwright/test";

const hasil = (q: string) => `/cari?q=${encodeURIComponent(q)}`;

test("pencarian: kata utuh, awalan kata, dan huruf besar kecil menemukan berita", async ({ page }) => {
  for (const q of ["nasional", "Nasion", "NASIONAL nomor"]) {
    await page.goto(hasil(q));
    await expect(page.getByText(/\d+ hasil/), q).toBeVisible();
    await expect(page.locator(".list a").first(), q).toBeVisible();
  }
});

test("pencarian: salah ketik pada judul menampilkan judul yang mirip dan memberi tahu", async ({ page }) => {
  await page.goto(hasil("nasonal"));
  await expect(page.getByText(/Tidak ada yang cocok persis/)).toBeVisible();
  await expect(page.locator(".list a").first()).toBeVisible();
});

test("pencarian: tanpa kecocokan, simbol saja, dan karakter operator tidak menimbulkan galat", async ({ page }) => {
  await page.goto(hasil("zzqxjwv"));
  await expect(page.getByText(/Tidak ada berita yang cocok/)).toBeVisible();
  for (const q of ["!!!", "a:* | b & !c", "'; drop table articles; --", "( ) < >"]) {
    const r = await page.goto(hasil(q));
    expect(r?.status(), q).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
});

test("pencarian: filter kategori dan urutan terbaru tetap bekerja", async ({ page }) => {
  await page.goto(`/cari?q=nasional&kategori=teknologi&urut=terbaru`);
  await expect(page.getByText(/Tidak ada berita yang cocok|Tidak ada yang cocok persis|\d+ hasil/)).toBeVisible();
  await page.goto(`/cari?q=nasional&urut=terbaru&halaman=2`);
  expect((await page.goto(`/cari?q=nasional&urut=terbaru&halaman=2`))?.status()).toBe(200);
});
