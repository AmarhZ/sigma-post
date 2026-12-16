import assert from "node:assert/strict";
import { test } from "node:test";
import { clip, titleSize } from "../../src/lib/og";

test("titleSize mengecil bertahap menurut panjang judul", () => {
  assert.deepEqual([40, 80, 120, 200].map(titleSize), [76, 62, 52, 44]);
});

test("clip merapikan spasi dan memotong dengan tanda titik tiga", () => {
  assert.equal(clip("  Satu   dua\n tiga ", 50), "Satu dua tiga");
  const out = clip("a".repeat(30), 10);
  assert.equal(out.length, 10);
  assert.ok(out.endsWith("…"));
});
