import assert from "node:assert/strict";
import { test } from "node:test";
import { KINDS, MESSAGE_MAX, kindLabel, validateReport } from "../../src/lib/reports";

const ok = (o: Partial<{ kind: unknown; message: unknown; contact: unknown }> = {}) =>
  validateReport({ kind: "fakta", message: "Angka di paragraf kedua seharusnya 12 persen.", contact: "", ...o });

test("laporan sah diterima dan dirapikan", () => {
  const r = ok({ message: "  Angka   di\nparagraf\tkedua   keliru. ", contact: " pembaca@contoh.id " });
  assert.ok(r.ok);
  if (r.ok) assert.deepEqual(r.value, { kind: "fakta", message: "Angka di paragraf kedua keliru.", contact: "pembaca@contoh.id" });
});

test("jenis harus salah satu yang dikenal", () => {
  for (const kind of ["", "lain", undefined, null, 5, "FAKTA", { id: "fakta" }]) assert.equal(ok({ kind }).ok, false, String(kind));
  for (const k of KINDS) assert.equal(ok({ kind: k.id }).ok, true, k.id);
});

test("pesan terlalu pendek ditolak, terlalu panjang dipotong, karakter kendali dibuang", () => {
  assert.equal(ok({ message: "singkat" }).ok, false);
  assert.equal(ok({ message: "         " }).ok, false);
  assert.equal(ok({ message: undefined }).ok, false);
  const long = ok({ message: "a".repeat(MESSAGE_MAX + 500) });
  assert.ok(long.ok && long.value.message.length === MESSAGE_MAX);
  const ctl = ok({ message: "Ada\u0000karakter\u0007kendali di sini ya" });
  assert.ok(ctl.ok && !/[\u0000-\u001f]/.test(ctl.value.message));
});

test("email boleh kosong, tetapi bila diisi harus wajar dan tidak bisa menyisipkan parameter mailto", () => {
  assert.equal(ok({ contact: "" }).ok, true);
  assert.equal(ok({ contact: undefined }).ok, true);
  assert.equal(ok({ contact: "nama.belakang+uji@mail.contoh.co.id" }).ok, true);
  for (const bad of ["bukan-email", "a@b", "a b@c.id", "a@b.c", "<x>@b.id", "a@b.id?bcc=x@y.id", "a@b.id&cc=x@y.id", "a@b.id,c@d.id", "javascript:alert(1)"]) {
    assert.equal(ok({ contact: bad }).ok, false, bad);
  }
});

test("kindLabel memberi nama yang terbaca", () => {
  assert.equal(kindLabel("ketik"), "Salah ketik atau tata bahasa");
  assert.equal(kindLabel("tak-dikenal"), "tak-dikenal");
});
