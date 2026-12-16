import assert from "node:assert/strict";
import { test } from "node:test";
import { fingerprint, isNoise, sanitizeMessage, sanitizePath, sanitizeStack, validWebhook } from "../../src/lib/errors";

test("pesan: parameter kueri, email, alamat basis data, dan rahasia dibuang", () => {
  assert.equal(sanitizeMessage("Failed query: select 1 params: rahasia,x@y.id"), "Failed query: select 1");
  assert.equal(sanitizeMessage("Gagal untuk budi@contoh.id"), "Gagal untuk [email]");
  assert.match(sanitizeMessage("connect postgresql://u:p@host/db gagal"), /\[alamat-basis-data\]/);
  assert.doesNotMatch(sanitizeMessage("token=abc123 password: hunter2"), /abc123|hunter2/);
  assert.doesNotMatch(sanitizeMessage("Bearer eyJhbGciOi.xyz"), /eyJ/);
  assert.equal(sanitizeMessage(""), "(tanpa pesan)");
  assert.equal(sanitizeMessage("x".repeat(1000)).length, 300);
  assert.equal(sanitizeMessage("a\n\n  b\tc"), "a b c");
});

test("jejak: paling banyak 8 baris, tanpa parameter alamat dan email", () => {
  const raw = ["Error: x", ...Array.from({ length: 20 }, (_, i) => `    at fn${i} (/srv/app/src/lib/a.ts:${i}:1)`)].join("\n");
  const s = sanitizeStack(raw);
  assert.equal(s.split("\n").length, 8);
  assert.doesNotMatch(s, /\/srv\/app/);
  assert.doesNotMatch(sanitizeStack("    at f (https://x.id/_next/a.js?token=zzz:1:2)"), /token=zzz/);
  assert.equal(sanitizeStack(undefined), "");
  const dgnPesan = sanitizeStack("Error: gagal untuk budi@contoh.id params: ('rahasia')\n    at f (/a/b.ts:1:2)\nfn@https://x.id/a.js:3:4");
  assert.doesNotMatch(dgnPesan, /budi|rahasia|Error:/);
  assert.equal(dgnPesan.split("\n").length, 2);
});

test("jalur: tanpa kueri dan fragmen, harus diawali garis miring", () => {
  assert.equal(sanitizePath("/cari?q=rahasia#x"), "/cari");
  assert.equal(sanitizePath("https://evil.example/a"), "/");
  assert.equal(sanitizePath(undefined), "/");
  assert.equal(sanitizePath("/" + "a".repeat(500)).length, 200);
});

test("sidik jari: stabil, mengabaikan angka, membedakan sumber dan pesan", () => {
  const st = "at render (/x/a.ts:10:5)";
  const a = fingerprint("server", "Berita nomor 12 gagal", st);
  assert.equal(a, fingerprint("server", "Berita nomor 99 gagal", "at render (/x/a.ts:77:1)"));
  assert.notEqual(a, fingerprint("browser", "Berita nomor 12 gagal", st));
  assert.notEqual(a, fingerprint("server", "Hal lain gagal", st));
  assert.match(a, /^[0-9a-f]{16}$/);
});

test("kebisingan browser disaring, galat nyata tidak", () => {
  for (const m of ["ResizeObserver loop completed with undelivered notifications.", "Script error.", "Failed to fetch", "Load failed", "Loading chunk 12 failed.", ""]) assert.equal(isNoise(m, ""), true, m);
  assert.equal(isNoise("x", "at a (chrome-extension://abc/x.js:1:1)"), true);
  assert.equal(isNoise("Cannot read properties of undefined (reading 'map')", "at Foo (app.js:1:1)"), false);
});

test("webhook: https atau http ke komputer sendiri saja", () => {
  assert.equal(validWebhook("https://hooks.example/abc"), true);
  assert.equal(validWebhook("http://localhost:3199/hook"), true);
  for (const u of ["http://hooks.example/abc", "ftp://x", "bukan url", "", undefined]) assert.equal(validWebhook(u), false, String(u));
});
