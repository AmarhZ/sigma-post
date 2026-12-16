"use client";

import { useEffect } from "react";

export function ViewPing({ id }: { id: number }) {
  useEffect(() => {
    const key = `wl-seen-${id}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // Tanpa sessionStorage, hitungan bisa bertambah saat halaman dimuat ulang.
    }
    // Hanya nama host perujuk yang dikirim (tanpa jalur dan parameter); server menyimpan jenis sumbernya saja.
    let ref = "";
    try {
      ref = document.referrer ? new URL(document.referrer).hostname : "";
    } catch {
      ref = "";
    }
    fetch(`/api/view/${id}${ref ? `?r=${encodeURIComponent(ref)}` : ""}`, { method: "POST", keepalive: true }).catch(() => {});
  }, [id]);
  return null;
}
