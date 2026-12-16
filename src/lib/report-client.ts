"use client";

let sent = 0;
const seen = new Set<string>();

/** Mengirim galat dari browser ke /api/galat. Paling banyak 3 per muat halaman, dan pesan yang sama sekali saja. */
export function reportClientError(message: string, stack = ""): void {
  try {
    if (sent >= 3 || seen.has(message)) return;
    seen.add(message);
    sent++;
    fetch("/api/galat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message: message.slice(0, 500), stack: stack.slice(0, 2000), path: location.pathname }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Pelapor galat tidak boleh menimbulkan galat.
  }
}
