import test from "node:test";
import assert from "node:assert/strict";
import { parseTags } from "../../src/lib/tags";

test("memecah koma, merapikan spasi, mempertahankan huruf asli", () => {
  assert.deepEqual(parseTags("  Pemilu 2029 ,  Ekonomi   Digital "), [
    { name: "Pemilu 2029", slug: "pemilu-2029" },
    { name: "Ekonomi Digital", slug: "ekonomi-digital" },
  ]);
});
test("membuang duplikat menurut slug, dan entri kosong", () => {
  assert.deepEqual(parseTags("Banjir, banjir, ,BANJIR!,,").map((t) => t.slug), ["banjir"]);
});
test("paling banyak lima, dan nama dipotong 40 karakter", () => {
  assert.equal(parseTags("a1,b2,c3,d4,e5,f6,g7").length, 5);
  assert.ok(parseTags("x".repeat(100))[0].name.length <= 40);
});
test("tag tanpa huruf atau angka latin diabaikan, tag bernama 'berita' tetap sah", () => {
  assert.deepEqual(parseTags("日本, !!!, 😀"), []);
  assert.deepEqual(parseTags("Berita"), [{ name: "Berita", slug: "berita" }]);
});
test("karakter berbahaya tidak lolos ke slug", () => {
  const [t] = parseTags("<script>alert(1)</script>");
  assert.match(t.slug, /^[a-z0-9-]+$/);
});
