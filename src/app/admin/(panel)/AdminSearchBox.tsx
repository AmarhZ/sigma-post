"use client";

import { useEffect, useRef } from "react";

/** Kotak cari di menu samping. Tombol "/" memindahkan fokus ke sini dari mana saja (kecuali saat sedang mengetik). */
export function AdminSearchBox() {
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      e.preventDefault();
      input.current?.focus();
      input.current?.select();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  return (
    <form action="/admin/cari" role="search" className="admin-search">
      <label htmlFor="cari-menu" className="sr-only">Cari di ruang redaksi</label>
      <input id="cari-menu" ref={input} name="q" type="search" placeholder="Cari (tekan /)" maxLength={100} autoComplete="off" onKeyDown={(e) => e.key === "Escape" && e.currentTarget.blur()} />
    </form>
  );
}
