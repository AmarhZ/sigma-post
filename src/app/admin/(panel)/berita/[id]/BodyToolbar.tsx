"use client";

import { useEffect } from "react";
import { insertLink, toggleBlock, toggleInline, type Sel } from "@/lib/editing";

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

export function BodyToolbar() {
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
  return (
    <div className="toolbar" role="toolbar" aria-label="Format isi berita" aria-controls="body">
      {b("Subjudul", "Subjudul", ACTIONS.h2)}
      {b("Kutipan", "Kutipan", ACTIONS.quote)}
      {b("Daftar", "Daftar", ACTIONS.list)}
      {b("Tebal", "B", ACTIONS.bold, "Tebal (Ctrl+B)")}
      {b("Miring", "I", ACTIONS.italic, "Miring (Ctrl+I)")}
      {b("Tautan", "Tautan", ACTIONS.link, "Tautan (Ctrl+K)")}
    </div>
  );
}
