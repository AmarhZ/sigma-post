import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { ImageError, MAX_BYTES, processImage } from "../../src/lib/images";

const warna = { r: 90, g: 140, b: 200 };
const kanvas = (w: number, h: number) => sharp({ create: { width: w, height: h, channels: 3, background: warna } });

test("foto miring: orientasi diterapkan, metadata dan GPS dibuang, dua ukuran WebP", async () => {
  const exif = { IFD0: { Make: "KameraUji" }, IFD3: { GPSLatitudeRef: "S", GPSLatitude: "6/1 12/1 0/1", GPSLongitudeRef: "E", GPSLongitude: "106/1 50/1 0/1" } };
  const src = await kanvas(2000, 1000).jpeg().withMetadata({ orientation: 6 }).withExif(exif).toBuffer();
  assert.ok((await sharp(src).metadata()).exif, "bahan uji harus punya EXIF");
  const r = await processImage(src);
  const big = await sharp(r.large).metadata();
  const small = await sharp(r.thumb).metadata();
  assert.equal(big.format, "webp");
  assert.equal(big.exif, undefined);
  assert.equal(small.exif, undefined);
  assert.deepEqual([r.width, r.height], [1000, 2000], "2000x1000 miring 90 derajat menjadi tegak");
  assert.equal(small.width, 640);
});

test("foto lebar tidak diperbesar, foto besar dikecilkan ke 1600", async () => {
  assert.equal((await processImage(await kanvas(1200, 800).png().toBuffer())).width, 1200);
  assert.equal((await processImage(await kanvas(3200, 1800).jpeg().toBuffer())).width, 1600);
});

test("ditolak: kosong, terlalu besar, bukan gambar, SVG, GIF, terlalu kecil", async () => {
  await assert.rejects(processImage(Buffer.alloc(0)), ImageError);
  await assert.rejects(processImage(Buffer.alloc(MAX_BYTES + 1)), /4 MB/);
  await assert.rejects(processImage(Buffer.from("bukan gambar, hanya teks")), /bukan gambar/);
  await assert.rejects(processImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900"><script>alert(1)</script></svg>')), ImageError);
  await assert.rejects(processImage(await kanvas(800, 600).gif().toBuffer()), /tidak didukung/);
  await assert.rejects(processImage(await kanvas(300, 200).png().toBuffer()), /terlalu kecil/);
});
