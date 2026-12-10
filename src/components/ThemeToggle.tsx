"use client";

import { useEffect, useState } from "react";

export function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.dataset.theme === "dark");
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.dataset.theme = next ? "dark" : "light";
    try {
      localStorage.setItem("wl-theme", next ? "dark" : "light");
    } catch {
      // Penyimpanan diblokir: tema tetap berlaku untuk halaman ini saja.
    }
  }

  return (
    <button type="button" className="link-btn" onClick={toggle}>
      {dark ? "Mode terang" : "Mode gelap"}
    </button>
  );
}
