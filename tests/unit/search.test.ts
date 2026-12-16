import assert from "node:assert/strict";
import { test } from "node:test";
import { prefixQuery, searchTokens } from "../../src/lib/queries";

test("searchTokens hanya menyisakan huruf dan angka, huruf kecil, maksimal 8 kata", () => {
  assert.deepEqual(searchTokens("  Pemilu 2029, APBN! "), ["pemilu", "2029", "apbn"]);
  assert.deepEqual(searchTokens("Dunia: Ékonomi & Bisnis"), ["dunia", "ékonomi", "bisnis"]);
  assert.equal(searchTokens("a b c d e f g h i j").length, 8);
  assert.deepEqual(searchTokens("!!! ??? ---"), []);
});

test("searchTokens menolak karakter khusus tsquery sehingga tidak bisa menyuntik operator", () => {
  const t = searchTokens("a:* | b & !c <-> d' ) (");
  assert.deepEqual(t, ["a", "b", "c", "d"]);
  for (const x of t) assert.match(x, /^[\p{L}\p{N}]+$/u);
});

test("prefixQuery menjadikan tiap kata sebagai awalan dan menggabungkannya dengan AND", () => {
  assert.equal(prefixQuery(["pemil", "2029"]), "pemil:* & 2029:*");
  assert.equal(prefixQuery([]), "");
});
