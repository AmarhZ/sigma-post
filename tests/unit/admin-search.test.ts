import assert from "node:assert/strict";
import { test } from "node:test";
import { HIT_START, HIT_STOP, articleIdFrom, likePattern, snippetParts } from "../../src/lib/admin-search";

test("likePattern membuat %, _ dan \\ harfiah", () => {
  assert.equal(likePattern("abc"), "%abc%");
  assert.equal(likePattern("50%"), "%50\\%%");
  assert.equal(likePattern("a_b"), "%a\\_b%");
  assert.equal(likePattern("a\\b"), "%a\\\\b%");
});

test("articleIdFrom hanya menerima nomor", () => {
  assert.equal(articleIdFrom("#12"), 12);
  assert.equal(articleIdFrom(" 7 "), 7);
  for (const q of ["", "#", "12a", "1 2", "-3", "1234567890", "banjir"]) assert.equal(articleIdFrom(q), null, q);
});

test("snippetParts memisahkan kata cocok dan membuang sintaks isi", () => {
  const raw = `Harga ${HIT_START}beras${HIT_STOP} naik **tajam** ![foto](/x.webp "ket") dan [laporan](https://a.id) baru`;
  const parts = snippetParts(raw);
  assert.deepEqual(parts.filter((p) => p.hit).map((p) => p.text), ["beras"]);
  const all = parts.map((p) => p.text).join("");
  assert.equal(all, "Harga beras naik tajam dan laporan baru");
});

test("snippetParts tidak pernah menghasilkan HTML dan tahan penanda tak berpasangan", () => {
  const parts = snippetParts(`<script>x</script> ${HIT_START}cari`);
  assert.ok(parts.every((p) => typeof p.text === "string"));
  assert.equal(parts.map((p) => p.text).join(""), "<script>x</script> cari");
  assert.deepEqual(snippetParts(""), []);
});
