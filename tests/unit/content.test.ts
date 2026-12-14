import test from "node:test";
import assert from "node:assert/strict";
import { parseBody, publishChecklist, splitHighlight } from "../../src/lib/content";
import { readMinutes, slugify } from "../../src/lib/format";
import { can, canEditArticle } from "../../src/lib/permissions";

test("parseBody mengenali paragraf, subjudul, kutipan, dan daftar", () => {
  const b = parseBody("Satu.\nlanjut.\n\n## Judul kecil\n\n> Kutip\n> dua baris\n\n- a\n- b\n\r\n\r\nPenutup");
  assert.deepEqual(b, [
    { type: "p", text: "Satu. lanjut." },
    { type: "h2", text: "Judul kecil" },
    { type: "quote", text: "Kutip dua baris" },
    { type: "list", items: ["a", "b"] },
    { type: "p", text: "Penutup" },
  ]);
});

test("parseBody mengabaikan blok kosong", () => {
  assert.deepEqual(parseBody("\n\n  \n\n"), []);
});

test("parseBody tidak menafsirkan HTML (React yang meloloskan teksnya)", () => {
  assert.deepEqual(parseBody("<script>x</script>"), [{ type: "p", text: "<script>x</script>" }]);
});

test("splitHighlight menyorot kata, tahan karakter regex, abaikan kata satu huruf", () => {
  assert.deepEqual(splitHighlight("Harga (naik) lagi", "(naik)"), [
    { text: "Harga ", hit: false }, { text: "(naik)", hit: true }, { text: " lagi", hit: false },
  ]);
  assert.deepEqual(splitHighlight("abc", "a"), [{ text: "abc", hit: false }]);
  assert.deepEqual(splitHighlight("Halo HALO", "halo").map((p) => p.hit), [true, false, true]);
});

test("slugify: aksen, simbol, panjang, dan kosong", () => {
  assert.equal(slugify("Pemilu 2029: Tiga Hal yang Perlu Diketahui!"), "pemilu-2029-tiga-hal-yang-perlu-diketahui");
  assert.equal(slugify("Café Ñandú"), "cafe-nandu");
  assert.equal(slugify("!!!"), "berita");
  const long = slugify("kata ".repeat(40));
  assert.ok(long.length <= 80 && !long.endsWith("-"));
});

test("readMinutes minimal 1 menit", () => {
  assert.equal(readMinutes(""), 1);
  assert.equal(readMinutes("kata ".repeat(1000)), 5);
});

const lengkap = { title: "t", summary: "s", body: "b", imageUrl: "", imageAlt: "", imageCaption: "", categoryId: 1 };
test("daftar periksa: lengkap tanpa foto", () => {
  assert.ok(publishChecklist(lengkap).every((i) => i.ok));
});
test("daftar periksa: foto wajib punya keterangan dan teks alternatif", () => {
  const r = publishChecklist({ ...lengkap, imageUrl: "/uploads/x.webp" });
  assert.deepEqual(r.filter((i) => !i.ok).map((i) => i.id), ["caption", "alt"]);
});
test("daftar periksa: kategori dan isi wajib", () => {
  const r = publishChecklist({ ...lengkap, body: "  ", categoryId: null });
  assert.deepEqual(r.filter((i) => !i.ok).map((i) => i.id), ["body", "category"]);
});

test("izin per peran", () => {
  assert.ok(can("penulis", "write") && !can("penulis", "publish"));
  assert.ok(can("editor", "publish") && !can("editor", "delete") && !can("editor", "users"));
  assert.ok(can("redaktur", "delete") && can("redaktur", "users") && can("redaktur", "homepage"));
  assert.ok(!can("tamu", "write") && !can("editor", "tidak-ada"));
});
test("penulis hanya mengedit tulisan sendiri", () => {
  assert.ok(canEditArticle("penulis", 5, 5));
  assert.ok(!canEditArticle("penulis", 5, 6));
  assert.ok(!canEditArticle("penulis", 5, null));
  assert.ok(canEditArticle("editor", 5, 6));
});
