import assert from "node:assert/strict";
import { test } from "node:test";
import { fileName, graceFromEnv, pickOrphans, type StoredFile } from "../../src/lib/orphans";

const now = new Date("2026-12-15T12:00:00Z");
const f = (name: string, jam: number): StoredFile => ({ name, ref: `foto/${name}`, uploadedAt: new Date(now.getTime() - jam * 3600_000) });

test("fileName mengambil nama berkas dari alamat Blob, alamat lokal, dan alamat berparameter", () => {
  assert.equal(fileName("https://abc.public.blob.vercel-storage.com/foto/besar-x1-ab12.webp"), "besar-x1-ab12.webp");
  assert.equal(fileName("/uploads/kecil-x1-ab12.webp"), "kecil-x1-ab12.webp");
  assert.equal(fileName("https://x.example/foto/a.webp?v=2#t"), "a.webp");
  assert.equal(fileName(""), "");
});

test("pickOrphans hanya memilih berkas tak terpakai yang sudah lewat masa tenggang", () => {
  const files = [f("pakai.webp", 100), f("yatim-lama.webp", 30), f("yatim-baru.webp", 2), f("tepat-batas.webp", 24)];
  const refs = ["https://a.public.blob.vercel-storage.com/foto/pakai.webp", ""];
  const out = pickOrphans(files, refs, now, 24 * 60).map((x) => x.name).sort();
  assert.deepEqual(out, ["tepat-batas.webp", "yatim-lama.webp"]);
});

test("pickOrphans tidak menghapus apa pun bila semua berkas dipakai", () => {
  const files = [f("a.webp", 99), f("b.webp", 99)];
  assert.deepEqual(pickOrphans(files, ["/uploads/a.webp", "/uploads/b.webp"], now, 0), []);
});

test("graceFromEnv memakai 24 jam bila nilai kosong, rusak, atau negatif", () => {
  const lama = process.env.ORPHAN_GRACE_MINUTES;
  try {
    for (const v of [undefined, "", "abc", "-5"]) {
      if (v === undefined) delete process.env.ORPHAN_GRACE_MINUTES;
      else process.env.ORPHAN_GRACE_MINUTES = v;
      assert.equal(graceFromEnv(), 1440, String(v));
    }
    process.env.ORPHAN_GRACE_MINUTES = "0";
    assert.equal(graceFromEnv(), 0);
  } finally {
    if (lama === undefined) delete process.env.ORPHAN_GRACE_MINUTES;
    else process.env.ORPHAN_GRACE_MINUTES = lama;
  }
});

test("pickOrphans tidak menghapus foto yang dipakai di isi berita walau tidak jadi foto utama", () => {
  const files = [f("besar-1600x900-aaa-11111111.webp", 99), f("kecil-1600x900-aaa-11111111.webp", 99), f("yatim.webp", 99)];
  const extra = ["besar-1600x900-aaa-11111111.webp", "kecil-1600x900-aaa-11111111.webp"];
  assert.deepEqual(pickOrphans(files, [], now, 0, extra).map((x) => x.name), ["yatim.webp"]);
});
