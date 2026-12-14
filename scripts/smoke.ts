/**
 * Uji asap setelah deploy: npm run smoke -- https://situsanda.example
 * Hanya membaca halaman publik. Tidak masuk, tidak menulis apa pun.
 */
const base = (process.argv[2] ?? "").replace(/\/$/, "");
if (!/^https?:\/\//.test(base)) {
  console.error("Pakai: npm run smoke -- https://alamat-situs-anda");
  process.exit(2);
}

let gagal = 0;
const cek = (nama: string, ok: boolean, rincian = "") => {
  if (!ok) gagal++;
  console.log(`${ok ? "LULUS" : "GAGAL"}  ${nama}${rincian ? "  | " + rincian : ""}`);
};
const ambil = (path: string, init?: RequestInit) => fetch(base + path, { redirect: "manual", ...init });

async function main() {
  const health = await ambil("/api/health");
  cek("kesehatan aplikasi dan database", health.status === 200, `status ${health.status}`);

  const home = await ambil("/");
  const html = await home.text();
  cek("beranda terbuka", home.status === 200 && /<h1/.test(html), `status ${home.status}`);
  const h = home.headers;
  cek("header keamanan", h.get("x-content-type-options") === "nosniff" && h.get("x-frame-options") === "DENY" && !!h.get("referrer-policy"));
  cek("CSP terpasang", /default-src 'self'/.test(h.get("content-security-policy") ?? "") && /frame-ancestors 'none'/.test(h.get("content-security-policy") ?? ""));
  cek("beranda boleh di-cache CDN 60 detik", /s-maxage=60/.test(h.get("cache-control") ?? ""), h.get("cache-control") ?? "tanpa header");
  cek("tidak membocorkan X-Powered-By", !h.get("x-powered-by"));
  cek("tautan RSS di head", /rel="alternate"[^>]*application\/rss\+xml/.test(html));

  const robots = await (await ambil("/robots.txt")).text();
  cek("robots.txt menutup /admin", /Disallow: \/admin/.test(robots));
  cek("robots.txt menunjuk sitemap dengan alamat situs ini", robots.includes(`Sitemap: ${base}/sitemap.xml`), "periksa NEXT_PUBLIC_SITE_URL bila gagal");

  const peta = await (await ambil("/sitemap.xml")).text();
  const alamat = [...peta.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  cek("sitemap memuat alamat situs ini", alamat.length > 0 && alamat.every((a) => a.startsWith(base + "/")), `${alamat.length} alamat`);
  cek("sitemap tidak memuat localhost", base.includes("localhost") || !alamat.some((a) => /localhost|127\.0\.0\.1/.test(a)));

  const rss = await ambil("/feed.xml");
  cek("RSS terbuka", rss.status === 200 && /rss\+xml/.test(rss.headers.get("content-type") ?? ""));

  const berita = alamat.find((a) => a.includes("/berita/"));
  if (berita) {
    const r = await fetch(berita);
    const t = await r.text();
    cek("satu berita terbuka dengan data terstruktur", r.status === 200 && /application\/ld\+json/.test(t), berita.replace(base, ""));
  } else {
    console.log("LEWAT  belum ada berita terbit, jadi halaman berita belum diperiksa (wajar untuk situs baru)");
  }

  const admin = await ambil("/admin");
  cek("/admin mengarah ke halaman masuk bila belum login", admin.status >= 300 && admin.status < 400 && /\/admin\/masuk/.test(admin.headers.get("location") ?? ""));
  const masuk = await ambil("/admin/masuk");
  cek("halaman masuk tidak diindeks", /noindex/.test(await masuk.text()));
  cek("halaman masuk tidak di-cache", !/s-maxage/.test(masuk.headers.get("cache-control") ?? "") && !/public/.test(masuk.headers.get("cache-control") ?? ""), masuk.headers.get("cache-control") ?? "");

  const cron = await ambil("/api/cron/publish");
  cek("cron menolak tanpa rahasia", cron.status === 401, `status ${cron.status}`);
  const foto = await ambil("/api/admin/foto", { method: "POST" });
  cek("unggah foto menolak tamu", foto.status === 401 || foto.status === 403, `status ${foto.status}`);

  const nf = await ambil("/berita/halaman-yang-pasti-tidak-ada");
  cek("halaman tak dikenal mengembalikan 404", nf.status === 404, `status ${nf.status}`);

  console.log(gagal ? `\n${gagal} pemeriksaan gagal.` : "\nSemua pemeriksaan lulus.");
  process.exit(gagal ? 1 : 0);
}

main().catch((e) => {
  console.error("Tidak bisa menghubungi situs:", e instanceof Error ? e.message : e);
  process.exit(1);
});
