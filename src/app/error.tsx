"use client";

import { useEffect } from "react";
import { reportClientError } from "@/lib/report-client";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  // Galat dari server sudah dicatat server (punya digest). Hanya galat yang terjadi di browser dilaporkan dari sini.
  useEffect(() => {
    if (!error.digest) reportClientError(error.message, error.stack ?? "");
  }, [error]);
  return (
    <main id="isi" className="wrap" style={{ padding: "48px var(--gutter)" }}>
      <div className="state" role="alert">
        <h1 style={{ fontSize: 24 }}>Halaman tidak bisa dimuat</h1>
        <p>Server gagal mengambil data. Coba muat ulang. Jika tetap gagal, periksa koneksi basis data di pengaturan Vercel.</p>
        <button type="button" className="btn" onClick={reset}>Muat ulang halaman</button>
      </div>
    </main>
  );
}
