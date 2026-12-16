import assert from "node:assert/strict";
import { test } from "node:test";
import { bodyImage, bodyImageProblems, imageMarkdown, imageRefsIn, parseImageLine, usedFileNames } from "../../src/lib/body-images";
import { parseBody, publishChecklist } from "../../src/lib/content";
import { insertBlock } from "../../src/lib/editing";

const BESAR = "/uploads/besar-1600x900-m5k2x1-ab12cd34.webp";
const BLOB = "https://abc123.public.blob.vercel-storage.com/foto/besar-1200x800-m5k2x1-ab12cd34.webp";

test("bodyImage menerima foto unggahan lokal dan Blob, lengkap dengan ukuran dan pasangan kecil", () => {
  const a = bodyImage(BESAR)!;
  assert.deepEqual([a.width, a.height, a.thumbWidth], [1600, 900, 640]);
  assert.equal(a.thumb, "/uploads/kecil-1600x900-m5k2x1-ab12cd34.webp");
  const b = bodyImage(BLOB)!;
  assert.equal(b.thumb, "https://abc123.public.blob.vercel-storage.com/foto/kecil-1200x800-m5k2x1-ab12cd34.webp");
  assert.equal(bodyImage("/uploads/besar-m5k2x1-ab12cd34.webp")!.thumb, null, "nama lama tanpa ukuran tetap diterima, tanpa srcset");
});

test("bodyImage menolak alamat luar, nama aneh, dan penyusupan jalur", () => {
  for (const u of [
    "https://evil.example/besar-1600x900-m5k2x1-ab12cd34.webp",
    "http://abc123.public.blob.vercel-storage.com/foto/besar-1600x900-m5k2x1-ab12cd34.webp",
    "https://abc123.public.blob.vercel-storage.com.evil.example/foto/besar-1600x900-m5k2x1-ab12cd34.webp",
    "https://abc123.public.blob.vercel-storage.com/lain/besar-1600x900-m5k2x1-ab12cd34.webp",
    "/uploads/../besar-1600x900-m5k2x1-ab12cd34.webp",
    "/uploads/kecil-1600x900-m5k2x1-ab12cd34.webp",
    "/uploads/besar-1600x900-m5k2x1-ab12cd34.png",
    "javascript:alert(1)",
    "data:image/png;base64,AAAA",
    "//evil.example/uploads/besar-1600x900-m5k2x1-ab12cd34.webp",
  ]) assert.equal(bodyImage(u), null, u);
});

test("parseImageLine membaca alt, alamat, dan keterangan; hanya bila seluruh paragraf adalah foto", () => {
  assert.deepEqual(parseImageLine(`![Dua orang berjabat tangan](${BESAR} "Pertemuan di Jakarta")`), { alt: "Dua orang berjabat tangan", url: BESAR, caption: "Pertemuan di Jakarta" });
  assert.deepEqual(parseImageLine(`![](${BESAR})`), { alt: "", url: BESAR, caption: "" });
  assert.equal(parseImageLine(`teks ![a](${BESAR})`), null);
  assert.equal(parseImageLine(`![a](${BESAR}) teks`), null);
});

test("parseBody mengubah paragraf foto sah menjadi blok img, dan membiarkan yang tidak sah sebagai teks", () => {
  const blocks = parseBody(`Awal.\n\n![Alt](${BESAR} "Ket")\n\n![Luar](https://evil.example/x.png)\n\nAkhir.`);
  assert.deepEqual(blocks.map((b) => b.type), ["p", "img", "p", "p"]);
  const img = blocks[1];
  assert.ok(img.type === "img" && img.alt === "Alt" && img.caption === "Ket" && img.image.width === 1600);
  assert.ok(blocks[2].type === "p" && blocks[2].text.includes("evil.example"), "alamat luar tidak pernah jadi gambar");
});

test("usedFileNames memuat pasangan besar dan kecil, dan melewati foto tidak sah", () => {
  const body = `![a](${BESAR})\n\n![b](https://evil.example/besar-1600x900-m5k2x1-ab12cd34.webp)\n\nteks`;
  assert.deepEqual(usedFileNames(body), ["besar-1600x900-m5k2x1-ab12cd34.webp", "kecil-1600x900-m5k2x1-ab12cd34.webp"]);
  assert.equal(imageRefsIn(body).length, 2);
});

test("imageMarkdown membuang karakter yang merusak sintaks", () => {
  assert.equal(imageMarkdown("Foto [aneh]\nbaris", BESAR, 'Ket "kutip"\nbaru'), `![Foto aneh baris](${BESAR} "Ket kutip baru")`);
  assert.equal(imageMarkdown("a", BESAR, "  "), `![a](${BESAR})`);
  assert.deepEqual(parseImageLine(imageMarkdown("a ] b", BESAR, 'c " d')), { alt: "a b", url: BESAR, caption: "c d" });
});

test("daftar periksa menahan penerbitan bila foto isi tanpa alt atau bukan unggahan", () => {
  const dasar = { title: "J", summary: "R", body: "", imageUrl: "", imageAlt: "", imageCaption: "", categoryId: 1 };
  const ok = (body: string) => publishChecklist({ ...dasar, body }).find((c) => c.id === "bodyphotos")!.ok;
  assert.equal(ok("Isi biasa."), true);
  assert.equal(ok(`![Alt](${BESAR})`), true);
  assert.equal(ok(`![](${BESAR})`), false);
  assert.equal(ok("![Alt](https://evil.example/x.png)"), false);
  assert.deepEqual(bodyImageProblems(`![](${BESAR})\n\n![x](https://evil.example/x.png)`), { invalid: 1, noAlt: 1 });
});

test("insertBlock menaruh foto sebagai paragraf sendiri setelah paragraf kursor", () => {
  const L = `![a](${BESAR})`;
  const r = insertBlock({ value: "Satu.\n\nDua.\n\nTiga.", start: 8, end: 8 }, L);
  assert.equal(r.value, `Satu.\n\nDua.\n\n${L}\n\nTiga.`);
  assert.equal(r.value.slice(0, r.start).endsWith(L), true);
  assert.equal(insertBlock({ value: "", start: 0, end: 0 }, L).value, L);
  assert.equal(insertBlock({ value: "Satu.\n\n", start: 7, end: 7 }, L).value, `Satu.\n\n${L}`);
  assert.equal(insertBlock({ value: "Hanya satu paragraf", start: 3, end: 3 }, L).value, `Hanya satu paragraf\n\n${L}`);
});
