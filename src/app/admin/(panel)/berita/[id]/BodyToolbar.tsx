"use client";

import { useEffect, useRef, useState } from "react";
import { insertBlock, insertLink, toggleBlock, toggleInline, type Sel } from "@/lib/editing";
import { imageMarkdown } from "@/lib/body-images";
import { shrink } from "./ImageField";

function apply(fn: (s: Sel) => Sel) {
  const el = document.getElementById("body") as HTMLTextAreaElement | null;
  if (!el || el.disabled) return;
  const r = fn({ value: el.value, start: el.selectionStart, end: el.selectionEnd });
  el.value = r.value;
  el.focus();
  el.setSelectionRange(r.start, r.end);
  // Memberi tahu simpan otomatis dan penanda "belum disimpan" bahwa isi berubah.
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

const ACTIONS = {
  h2: () => apply((s) => toggleBlock(s, "## ")),
  quote: () => apply((s) => toggleBlock(s, "> ")),
  list: () => apply((s) => toggleBlock(s, "- ")),
  bold: () => apply((s) => toggleInline(s, "**", "teks tebal")),
  italic: () => apply((s) => toggleInline(s, "*", "teks miring")),
  link: () => apply(insertLink),
};

type Uploaded = { url: string; thumbUrl: string; width: number; height: number };

/** Panel sisip foto: unggah, isi teks alternatif (wajib) dan keterangan, lalu sisipkan sebagai paragraf sendiri. */
function PhotoPanel({ onClose }: { onClose: () => void }) {
  const [photo, setPhoto] = useState<Uploaded | null>(null);
  const [alt, setAlt] = useState("");
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const file = useRef<HTMLInputElement>(null);

  async function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    if (!picked) return;
    setError("");
    setBusy(true);
    try {
      const f = await shrink(picked);
      const body = new FormData();
      body.append("foto", f);
      const res = await fetch("/api/admin/foto", { method: "POST", body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Unggah gagal. Coba lagi.");
      setPhoto(data as Uploaded);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unggah gagal. Coba lagi.");
    } finally {
      setBusy(false);
      if (file.current) file.current.value = "";
    }
  }

  function insert() {
    if (!photo) return;
    if (!alt.trim()) {
      setError("Isi teks alternatif: gambaran singkat foto untuk pembaca yang tidak melihatnya.");
      return;
    }
    const line = imageMarkdown(alt, photo.url, caption);
    apply((s) => insertBlock(s, line));
    onClose();
  }

  // Enter di kolom isian tidak boleh mengirim formulir berita.
  const onEnter = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      insert();
    }
  };

  return (
    <div className="photo-panel" role="group" aria-label="Sisipkan foto ke isi berita">
      <div className="field">
        <label htmlFor="isi-foto-file">Pilih foto</label>
        <input id="isi-foto-file" ref={file} type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} disabled={busy} style={{ minHeight: 44 }} />
        <span className="hint">JPG, PNG, atau WebP, lebar minimal 600 piksel, maksimal 4 MB.</span>
      </div>
      <div role="status" aria-live="polite">{busy && <p className="meta">Mengunggah dan memproses foto...</p>}</div>
      {photo && (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photo.thumbUrl || photo.url} alt="Pratinjau foto yang akan disisipkan" style={{ maxWidth: 240, borderRadius: 8, border: "1px solid var(--line)", marginBottom: 12 }} />
          <div className="field">
            <label htmlFor="isi-foto-alt">Teks alternatif (wajib)</label>
            <input id="isi-foto-alt" type="text" value={alt} onChange={(e) => setAlt(e.target.value)} onKeyDown={onEnter} maxLength={200} />
          </div>
          <div className="field">
            <label htmlFor="isi-foto-ket">Keterangan foto (tampil di bawah foto)</label>
            <input id="isi-foto-ket" type="text" value={caption} onChange={(e) => setCaption(e.target.value)} onKeyDown={onEnter} maxLength={200} />
          </div>
        </>
      )}
      {error && <div className="banner err" role="alert">{error}</div>}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" className="btn small" onClick={insert} disabled={!photo || busy}>Sisipkan ke isi</button>
        <button type="button" className="btn secondary small" onClick={onClose}>Batal</button>
      </div>
    </div>
  );
}

export function BodyToolbar() {
  const [photoOpen, setPhotoOpen] = useState(false);
  useEffect(() => {
    const el = document.getElementById("body");
    if (!el) return;
    function onKey(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return;
      const k = e.key.toLowerCase();
      const act = k === "b" ? ACTIONS.bold : k === "i" ? ACTIONS.italic : k === "k" ? ACTIONS.link : null;
      if (!act) return;
      e.preventDefault();
      act();
    }
    el.addEventListener("keydown", onKey);
    return () => el.removeEventListener("keydown", onKey);
  }, []);

  const b = (label: string, text: string, fn: () => void, title?: string) => (
    <button type="button" className="btn secondary small tool" onClick={fn} aria-label={label} title={title ?? label}>{text}</button>
  );
  const openPhoto = () => {
    const el = document.getElementById("body") as HTMLTextAreaElement | null;
    if (!el || el.disabled) return;
    setPhotoOpen(true);
  };
  return (
    <>
    <div className="toolbar" role="toolbar" aria-label="Format isi berita" aria-controls="body">
      {b("Subjudul", "Subjudul", ACTIONS.h2)}
      {b("Kutipan", "Kutipan", ACTIONS.quote)}
      {b("Daftar", "Daftar", ACTIONS.list)}
      {b("Tebal", "B", ACTIONS.bold, "Tebal (Ctrl+B)")}
      {b("Miring", "I", ACTIONS.italic, "Miring (Ctrl+I)")}
      {b("Tautan", "Tautan", ACTIONS.link, "Tautan (Ctrl+K)")}
      {b("Foto", "Foto", openPhoto, "Sisipkan foto ke isi berita")}
    </div>
    {photoOpen && <PhotoPanel onClose={() => setPhotoOpen(false)} />}
    </>
  );
}
