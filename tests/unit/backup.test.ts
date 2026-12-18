import assert from "node:assert/strict";
import { test } from "node:test";
import { backupFileName, csvCell, safeUser, toCsv } from "../../src/lib/backup";

test("csvCell memberi kutip dan melepas sel dari tafsir rumus", () => {
  assert.equal(csvCell("biasa"), "biasa");
  assert.equal(csvCell('a,b "c"'), '"a,b ""c"""');
  assert.equal(csvCell("baris\nbaru"), '"baris\nbaru"');
  assert.equal(csvCell(null), "");
  assert.equal(csvCell(12), "12");
  assert.equal(csvCell(new Date("2026-12-16T00:00:00Z")), "2026-12-16T00:00:00.000Z");
  for (const bad of ["=HYPERLINK(\"http://x\")", "+1+1", "-2", "@SUM(A1)", "\tx", "\rx"]) {
    assert.ok(csvCell(bad).replace(/^"/, "").startsWith("'"), JSON.stringify(bad));
  }
});

test("toCsv: BOM, CRLF, urutan kolom", () => {
  const out = toCsv([{ key: "a", label: "Kolom A" }, { key: "b", label: "B" }], [{ a: 1, b: "x,y" }, { a: "=1", b: null }]);
  assert.equal(out, "﻿Kolom A,B\r\n1,\"x,y\"\r\n'=1,\r\n");
});

test("nama berkas memakai tanggal Jakarta", () => {
  assert.equal(backupFileName(new Date("2026-12-16T18:00:00Z"), "json"), "sigma-post-cadangan-2026-12-17.json");
  assert.equal(backupFileName(new Date("2026-12-16T05:00:00Z"), "csv"), "sigma-post-berita-2026-12-16.csv");
});

test("safeUser membuang semua rahasia", () => {
  const u = { id: 1, name: "A", email: "a@b.id", role: "redaktur", active: true, bio: "", createdAt: new Date(0), passwordHash: "h", totpSecret: "s", recoveryCodes: ["x"], sessionVersion: 3 };
  const s = safeUser(u);
  assert.deepEqual(Object.keys(s).sort(), ["active", "bio", "createdAt", "email", "id", "name", "role"]);
});
