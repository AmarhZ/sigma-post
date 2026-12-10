"use client";

import { useEffect, useState } from "react";

const SIZES = [18, 20, 22, 24];

export function ArticleTools({ url, title }: { url: string; title: string }) {
  const [size, setSize] = useState(1);
  const [status, setStatus] = useState("");

  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem("wl-size"));
      if (Number.isInteger(saved) && saved >= 0 && saved < SIZES.length) setSize(saved);
    } catch {
      // Penyimpanan diblokir: pakai ukuran bawaan.
    }
  }, []);

  useEffect(() => {
    document.getElementById("isi-artikel")?.style.setProperty("--article-size", `${SIZES[size]}px`);
  }, [size]);

  function change(delta: number) {
    const next = Math.min(SIZES.length - 1, Math.max(0, size + delta));
    setSize(next);
    try {
      localStorage.setItem("wl-size", String(next));
    } catch {
      // Abaikan: ukuran tetap berlaku untuk halaman ini.
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setStatus("Tautan disalin.");
    } catch {
      setStatus("Tautan tidak bisa disalin otomatis. Salin dari bilah alamat.");
    }
  }

  const wa = `https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`;

  return (
    <div className="tools">
      <a className="btn secondary small" href={wa} target="_blank" rel="noopener noreferrer">
        Bagikan ke WhatsApp
      </a>
      <button type="button" className="btn secondary small" onClick={copy}>Salin tautan</button>
      <button type="button" className="btn secondary small" onClick={() => change(-1)} disabled={size === 0} aria-label="Perkecil teks">A-</button>
      <button type="button" className="btn secondary small" onClick={() => change(1)} disabled={size === SIZES.length - 1} aria-label="Perbesar teks">A+</button>
      <span role="status" className="meta">{status}</span>
    </div>
  );
}
