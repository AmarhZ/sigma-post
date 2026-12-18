import assert from "node:assert/strict";
import { test } from "node:test";
import { neighbours, validateSeries } from "../../src/lib/series";

test("liputan sah dirapikan dan diberi alamat dari judul", () => {
  const r = validateSeries({ title: "  Banjir   Jakarta\n2026 ", description: "  Pantauan\t  harian. " });
  assert.ok(r.ok);
  if (r.ok) assert.deepEqual(r.value, { title: "Banjir Jakarta 2026", description: "Pantauan harian.", slug: "banjir-jakarta-2026" });
});

test("judul dan deskripsi dibatasi", () => {
  const e = (title: unknown, description: unknown = "") => {
    const r = validateSeries({ title, description });
    return r.ok ? "ok" : r.error;
  };
  assert.equal(e("ab"), "judul-pendek");
  assert.equal(e(undefined), "judul-pendek");
  assert.equal(e(5), "judul-pendek");
  assert.equal(e("x".repeat(101)), "judul-panjang");
  assert.equal(e("Judul sah", "y".repeat(401)), "deskripsi-panjang");
  assert.equal(e("!!!???"), "judul-tanpa-huruf");
  assert.equal(e("Judul sah", "y".repeat(400)), "ok");
  assert.equal(e("Berita utama pekan ini"), "ok");
});

test("neighbours memberi posisi dan tetangga", () => {
  const items = [{ id: 5 }, { id: 9 }, { id: 2 }];
  assert.deepEqual(neighbours(items, 5), { index: 1, total: 3, prev: null, next: { id: 9 } });
  assert.deepEqual(neighbours(items, 2), { index: 3, total: 3, prev: { id: 9 }, next: null });
  assert.equal(neighbours(items, 77), null);
  assert.equal(neighbours([], 1), null);
});
