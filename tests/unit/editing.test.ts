import test from "node:test";
import assert from "node:assert/strict";
import { insertLink, toggleBlock, toggleInline } from "../../src/lib/editing";
import { parseInline, safeHref, stripInline } from "../../src/lib/inline";

const at = (value: string, start: number, end = start) => ({ value, start, end });

test("subjudul: mengubah paragraf di kursor, hanya paragraf itu", () => {
  const r = toggleBlock(at("Satu.\n\nDua baris\nlanjut\n\nTiga.", 10), "## ");
  assert.equal(r.value, "Satu.\n\n## Dua baris lanjut\n\nTiga.");
});
test("subjudul: menekan lagi melepas", () => {
  assert.equal(toggleBlock(at("## Judul", 3), "## ").value, "Judul");
});
test("kutipan dan daftar: tiap baris diberi awalan, dan bisa dilepas", () => {
  const q = toggleBlock(at("a\nb", 0, 3), "> ");
  assert.equal(q.value, "> a\n> b");
  assert.equal(toggleBlock(q, "> ").value, "a\nb");
  assert.equal(toggleBlock(at("a\nb", 0), "- ").value, "- a\n- b");
});
test("berpindah jenis blok mengganti awalan lama", () => {
  assert.equal(toggleBlock(at("> kutip", 2), "- ").value, "- kutip");
  assert.equal(toggleBlock(at("- butir", 2), "## ").value, "## butir");
});
test("blok kosong dan teks kosong", () => {
  assert.equal(toggleBlock(at("", 0), "## ").value, "## ");
  assert.equal(toggleBlock(at("a\n\n", 3), "- ").value, "a\n\n- ");
});
test("tebal: membungkus seleksi, memakai contoh teks bila kosong, melepas bila ditekan lagi", () => {
  const w = toggleInline(at("ini penting ya", 4, 11), "**", "tebal");
  assert.equal(w.value, "ini **penting** ya");
  assert.equal(w.value.slice(w.start, w.end), "penting");
  assert.equal(toggleInline(w, "**", "tebal").value, "ini penting ya");
  const e = toggleInline(at("", 0), "**", "tebal");
  assert.equal(e.value, "**tebal**");
  assert.equal(e.value.slice(e.start, e.end), "tebal");
});
test("miring tidak salah melepas bagian dari tebal", () => {
  const r = toggleInline(at("**kata**", 2, 6), "*", "miring");
  assert.equal(r.value, "***kata***");
});
test("tautan: label dari seleksi, alamat terpilih", () => {
  const r = insertLink(at("lihat laporan itu", 6, 13));
  assert.equal(r.value, "lihat [laporan](https://) itu");
  assert.equal(r.value.slice(r.start, r.end), "https://");
});

test("inline: tebal, miring, tautan, dan teks biasa", () => {
  assert.deepEqual(parseInline("a **b** *c* [d](https://x.id/y) e"), [
    { type: "text", text: "a " }, { type: "strong", text: "b" }, { type: "text", text: " " },
    { type: "em", text: "c" }, { type: "text", text: " " }, { type: "link", text: "d", href: "https://x.id/y" }, { type: "text", text: " e" },
  ]);
});
test("inline: tautan berbahaya tetap jadi teks", () => {
  for (const bad of ["javascript:alert(1)", "data:text/html,x", "//jahat.example", "ftp://x"]) {
    const r = parseInline(`[klik](${bad})`);
    assert.ok(r.every((p) => p.type === "text"), bad);
    assert.equal(r.map((p) => p.text).join(""), `[klik](${bad})`);
  }
  assert.ok(safeHref("/kategori/politik") && safeHref("http://a.id") && !safeHref("//a.id"));
});
test("inline: tanda tak berpasangan dan bintang tunggal dibiarkan", () => {
  assert.deepEqual(parseInline("2 * 3 = 6 dan **belum"), [{ type: "text", text: "2 * 3 = 6 dan **belum" }]);
});
test("inline: HTML tidak diubah (React yang meloloskan)", () => {
  assert.deepEqual(parseInline("<b>x</b>"), [{ type: "text", text: "<b>x</b>" }]);
});
test("stripInline membuang tanda", () => {
  assert.equal(stripInline("**a** [b](/c) *d*"), "a b d");
});
