import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

/**
 * Kebijakan isi (CSP).
 * Nonce per permintaan tidak dipakai karena halaman pembaca di-cache di CDN: nonce yang tersimpan akan basi.
 * Sebagai gantinya, skrip dibatasi ke asal sendiri ('unsafe-inline' diperlukan oleh skrip bawaan Next dan skrip tema).
 * Yang tetap terjaga: tidak ada skrip, bingkai, formulir, atau koneksi ke situs lain, dan tidak ada objek/plugin.
 * 'unsafe-eval' hanya dibuka saat pengembangan (Next membutuhkannya untuk hot reload).
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.public.blob.vercel-storage.com",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
];

/**
 * Cache CDN untuk halaman pembaca: satu render dipakai bersama selama 60 detik, lalu disegarkan di belakang layar.
 * Halaman pembaca tidak memuat apa pun yang khusus pengguna, jadi aman dibagi.
 * Ruang redaksi dan API tidak termasuk dan tetap tidak boleh disimpan.
 */
const readerCache = [{ key: "Cache-Control", value: "public, max-age=0, s-maxage=60, stale-while-revalidate=300" }];
const readerPaths = ["/", "/terkini", "/koreksi", "/cari", "/kategori/:slug", "/topik/:slug", "/liputan", "/liputan/:slug", "/penulis/:id", "/berita/:slug", "/sitemap.xml"];

const config: NextConfig = {
  poweredByHeader: false,
  // Huruf kartu berbagi dibaca lewat fs saat berjalan, jadi harus ikut dikemas ke fungsi di Vercel.
  outputFileTracingIncludes: { "/og/[slug]": ["./src/assets/newsreader-700.woff"] },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      ...readerPaths.map((source) => ({ source, headers: readerCache })),
    ];
  },
};

export default config;
