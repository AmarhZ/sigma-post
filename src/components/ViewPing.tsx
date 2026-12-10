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
    fetch(`/api/view/${id}`, { method: "POST", keepalive: true }).catch(() => {});
  }, [id]);
  return null;
}
