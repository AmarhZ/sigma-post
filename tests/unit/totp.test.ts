import test from "node:test";
import assert from "node:assert/strict";
import { base32Decode, base32Encode, decryptSecret, encryptSecret, generateRecoveryCodes, normalizeRecovery, totpAt, verifyTotp } from "../../src/lib/totp";

process.env.AUTH_SECRET = "kunci-uji-0123456789abcdef";

// Vektor uji RFC 6238 (SHA-1). Rahasia: ASCII "12345678901234567890". Kode 6 digit terakhir dari tabel RFC.
const SECRET = base32Encode(Buffer.from("12345678901234567890"));
const VECTORS: [number, string][] = [
  [59, "287082"],
  [1111111109, "081804"],
  [1111111111, "050471"],
  [1234567890, "005924"],
  [2000000000, "279037"],
  [20000000000, "353130"],
];

for (const [t, code] of VECTORS) {
  test(`RFC 6238: waktu ${t} menghasilkan ${code}`, () => {
    assert.equal(totpAt(SECRET, t * 1000), code);
  });
}

test("verifyTotp menerima satu langkah sebelum dan sesudah, menolak yang lebih jauh", () => {
  const t = 1234567890_000;
  assert.notEqual(verifyTotp(SECRET, totpAt(SECRET, t), t), null);
  assert.notEqual(verifyTotp(SECRET, totpAt(SECRET, t - 30_000), t), null);
  assert.notEqual(verifyTotp(SECRET, totpAt(SECRET, t + 30_000), t), null);
  assert.equal(verifyTotp(SECRET, totpAt(SECRET, t - 90_000), t), null);
});

test("verifyTotp menolak masukan yang bukan 6 digit", () => {
  for (const bad of ["", "12345", "1234567", "abcdef", "12 34 5x"]) assert.equal(verifyTotp(SECRET, bad), null);
});

test("base32 bolak-balik", () => {
  const b = Buffer.from([0, 1, 2, 250, 251, 252, 253, 254, 255]);
  assert.deepEqual(base32Decode(base32Encode(b)), b);
});

test("enkripsi rahasia bolak-balik, dan rusak jika disentuh", () => {
  const enc = encryptSecret("RAHASIA");
  assert.equal(decryptSecret(enc), "RAHASIA");
  assert.notEqual(encryptSecret("RAHASIA"), enc, "IV acak");
  const parts = enc.split(":");
  parts[2] = Buffer.from("xxxxxxx").toString("base64");
  assert.throws(() => decryptSecret(parts.join(":")));
});

test("kode pemulihan: 8 kode unik, tanpa huruf yang mudah tertukar", () => {
  const codes = generateRecoveryCodes();
  assert.equal(codes.length, 8);
  assert.equal(new Set(codes).size, 8);
  for (const c of codes) assert.match(c, /^[A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}$/);
});

test("normalizeRecovery mengabaikan huruf kecil, spasi, dan tanda hubung", () => {
  assert.equal(normalizeRecovery("ab3de-fgh2j"), "AB3DEFGH2J");
});
