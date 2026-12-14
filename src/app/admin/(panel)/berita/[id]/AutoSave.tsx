"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Status = { kind: "diam" | "menyimpan" | "tersimpan" | "gagal" | "mati"; text: string };
const DELAY = 4000;
const FIELDS = ["title", "summary", "body"] as const;

function jam(d = new Date()) {
  return new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "Asia/Jakarta" }).format(d).replace(":", ".");
}

/**
 * Menyimpan judul, ringkasan, dan isi sendiri beberapa detik setelah berhenti mengetik (hanya draf dan review),
 * memperingatkan sebelum halaman ditutup bila ada isian yang belum disimpan, dan membuka pratinjau.
 */
export function AutoSave({ id, since, enabled, reason }: { id: number; since: number; enabled: boolean; reason: string }) {
  const [st, setSt] = useState<Status>(enabled ? { kind: "diam", text: "Draf tersimpan otomatis saat Anda berhenti mengetik." } : { kind: "mati", text: reason });
  const version = useRef(since);
  const dirty = useRef(new Set<string>()); // isian yang belum tersimpan ke server
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inflight = useRef<Promise<void> | null>(null);

  const read = () => {
    const f = document.getElementById("editor") as HTMLFormElement | null;
    return f ? Object.fromEntries(FIELDS.map((n) => [n, (f.elements.namedItem(n) as HTMLInputElement | null)?.value ?? ""])) : null;
  };

  const flush = useCallback(async () => {
    if (!enabled) return;
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    if (inflight.current) await inflight.current;
    if (!FIELDS.some((n) => dirty.current.has(n))) return;
    const data = read();
    if (!data) return;
    const sent = FIELDS.filter((n) => dirty.current.has(n));
    setSt({ kind: "menyimpan", text: "Menyimpan..." });
    inflight.current = (async () => {
      try {
        const r = await fetch(`/api/admin/autosave/${id}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...data, since: version.current }),
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) {
          setSt({ kind: "gagal", text: `${j.error ?? "Gagal menyimpan otomatis."} Tekan Simpan agar tulisan tidak hilang.` });
          return;
        }
        version.current = j.updatedAt;
        // Hanya isian yang dikirim yang dianggap tersimpan; ketikan baru selama pengiriman tetap menunggu.
        const now = read();
        for (const n of sent) if (now && now[n] === data[n]) dirty.current.delete(n);
        setSt({ kind: "tersimpan", text: `Tersimpan otomatis pukul ${jam()} WIB.` });
        if (FIELDS.some((n) => dirty.current.has(n))) timer.current = setTimeout(flush, DELAY);
      } catch {
        setSt({ kind: "gagal", text: "Tidak bisa menghubungi server. Tekan Simpan setelah koneksi pulih." });
      } finally {
        inflight.current = null;
      }
    })();
    await inflight.current;
  }, [enabled, id]);

  useEffect(() => {
    const form = document.getElementById("editor") as HTMLFormElement | null;
    if (!form) return;
    const onInput = (e: Event) => {
      const t = e.target as HTMLInputElement;
      if (!t.name) return;
      dirty.current.add(t.name);
      if (enabled && (FIELDS as readonly string[]).includes(t.name)) {
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(flush, DELAY);
      }
    };
    const onSubmit = () => { dirty.current.clear(); if (timer.current) clearTimeout(timer.current); };
    const onLeave = (e: BeforeUnloadEvent) => {
      if (dirty.current.size === 0) return;
      e.preventDefault();
      e.returnValue = "";
    };
    form.addEventListener("input", onInput);
    form.addEventListener("change", onInput);
    form.addEventListener("submit", onSubmit);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      form.removeEventListener("input", onInput);
      form.removeEventListener("change", onInput);
      form.removeEventListener("submit", onSubmit);
      window.removeEventListener("beforeunload", onLeave);
      if (timer.current) clearTimeout(timer.current);
    };
  }, [enabled, flush]);

  async function preview(e: React.MouseEvent<HTMLAnchorElement>) {
    e.preventDefault();
    const w = window.open("", "_blank"); // dibuka dulu secara sinkron supaya tidak diblokir peramban
    await flush();
    const url = `/admin/pratinjau/${id}`;
    if (w) w.location.href = url;
    else window.location.href = url;
  }

  return (
    <div style={{ marginBottom: 16 }}>
      <p className={`autosave ${st.kind}`} role="status" aria-live="polite" id="autosave-status">{st.text}</p>
      <a className="btn secondary small" href={`/admin/pratinjau/${id}`} target="_blank" rel="noopener" onClick={preview} id="pratinjau">Pratinjau</a>
    </div>
  );
}
