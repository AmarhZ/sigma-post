import assert from "node:assert/strict";
import { test } from "node:test";
import { changePercent, classifySource, dayKey, fillSeries, isBot, lastDays, niceMax, parseRange } from "../../src/lib/analytics";

test("classifySource memilah perujuk menjadi lima jenis", () => {
  const site = "sigmapost.id";
  assert.equal(classifySource("", site), "langsung");
  assert.equal(classifySource(null, site), "langsung");
  assert.equal(classifySource("www.google.com", site), "pencarian");
  assert.equal(classifySource("www.google.co.id", site), "pencarian");
  assert.equal(classifySource("duckduckgo.com", site), "pencarian");
  assert.equal(classifySource("l.facebook.com", site), "sosial");
  assert.equal(classifySource("t.co", site), "sosial");
  assert.equal(classifySource("x.com", site), "sosial");
  assert.equal(classifySource("www.sigmapost.id", site), "internal");
  assert.equal(classifySource("sigmapost.id", "www.sigmapost.id:3000"), "internal");
  assert.equal(classifySource("blog.contoh.net", site), "lainnya");
});

test("classifySource tidak tertipu nama yang mirip dan menolak masukan aneh", () => {
  const site = "sigmapost.id";
  assert.equal(classifySource("notfacebook.com", site), "lainnya");
  assert.equal(classifySource("facebook.com.evil.example", site), "lainnya");
  assert.equal(classifySource("googleapis.example.net", site), "lainnya");
  assert.equal(classifySource("a b", site), "langsung");
  assert.equal(classifySource("<script>", site), "langsung");
  assert.equal(classifySource("x".repeat(500) + ".com", site), "langsung");
});

test("isBot mengenali robot dan UA kosong, tetapi tidak browser biasa", () => {
  for (const ua of ["Googlebot/2.1", "Mozilla/5.0 (compatible; bingbot/2.0)", "curl/8.0", "Mozilla/5.0 HeadlessChrome/120", "facebookexternalhit/1.1", "", null, undefined]) {
    assert.equal(isBot(ua), true, String(ua));
  }
  assert.equal(isBot("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36"), false);
  assert.equal(isBot("Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Version/17.5 Mobile Safari/604.1"), false);
});

test("dayKey memakai zona Jakarta, bukan UTC", () => {
  assert.equal(dayKey(new Date("2026-12-15T17:30:00Z")), "2026-12-16"); // 00.30 WIB
  assert.equal(dayKey(new Date("2026-12-15T16:59:00Z")), "2026-12-15"); // 23.59 WIB
});

test("lastDays berurutan dari tertua ke hari ini dan fillSeries mengisi nol", () => {
  const now = new Date("2026-12-16T05:00:00Z");
  const days = lastDays(4, now);
  assert.deepEqual(days, ["2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16"]);
  assert.deepEqual(fillSeries([{ day: "2026-12-14", views: 7 }, { day: "2020-01-01", views: 9 }], days).map((d) => d.views), [0, 7, 0, 0]);
});

test("parseRange, changePercent, dan niceMax", () => {
  assert.deepEqual([parseRange("7"), parseRange("90"), parseRange("abc"), parseRange(undefined), parseRange("15")], [7, 90, 30, 30, 30]);
  assert.equal(changePercent(150, 100), 50);
  assert.equal(changePercent(50, 100), -50);
  assert.equal(changePercent(10, 0), null);
  assert.equal(changePercent(100, 100), 0);
  assert.deepEqual([0, 1, 3, 7, 12, 90, 430, 1200].map(niceMax), [4, 1, 5, 10, 20, 100, 500, 2000]);
});
