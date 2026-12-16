"use client";

import { useState } from "react";
import { CONTACT_MAX, KINDS, MESSAGE_MAX, MESSAGE_MIN } from "@/lib/reports";

/** Formulir "Laporkan kesalahan" di bawah berita. Tidak meminta nama; email boleh dikosongkan. */
export function ReportForm({ articleId }: { articleId: number }) {
  const [kind, setKind] = useState("");
  const [message, setMessage] = useState("");
  const [contact, setContact] = useState("");
  const [website, setWebsite] = useState(""); // jebakan bot
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/laporan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ articleId, kind, message, contact, website }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Laporan belum terkirim. Coba lagi.");
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Laporan belum terkirim. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="report" id="laporkan">
      <summary>Menemukan kesalahan? Laporkan ke redaksi</summary>
      {done ? (
        <div className="banner ok" role="status">
          Terima kasih. Laporan Anda sudah diterima redaksi. Bila terbukti keliru, berita akan dikoreksi dan catatannya ditulis di bawah berita.
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <div className="field">
            <label htmlFor="lap-jenis">Jenis kesalahan</label>
            <select id="lap-jenis" value={kind} onChange={(e) => setKind(e.target.value)} required>
              <option value="">Pilih jenis</option>
              {KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="lap-pesan">Apa yang keliru, dan seharusnya bagaimana?</label>
            <textarea id="lap-pesan" value={message} onChange={(e) => setMessage(e.target.value)} minLength={MESSAGE_MIN} maxLength={MESSAGE_MAX} rows={4} required />
            <span className="hint">Sebutkan kalimat atau angkanya. Sertakan sumber bila ada. {message.length}/{MESSAGE_MAX}</span>
          </div>
          <div className="field">
            <label htmlFor="lap-kontak">Email (boleh dikosongkan)</label>
            <input id="lap-kontak" type="email" value={contact} onChange={(e) => setContact(e.target.value)} maxLength={CONTACT_MAX} autoComplete="email" />
            <span className="hint">Hanya dipakai bila redaksi perlu bertanya. Dihapus bersama laporan ini setelah 6 bulan sejak ditangani.</span>
          </div>
          {/* Jebakan bot: tidak terlihat dan tidak bisa difokus oleh manusia. */}
          <div aria-hidden="true" style={{ position: "absolute", left: -10000, width: 1, height: 1, overflow: "hidden" }}>
            <label htmlFor="lap-web">Jangan diisi</label>
            <input id="lap-web" type="text" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
          </div>
          {error && <div className="banner err" role="alert">{error}</div>}
          <button className="btn" type="submit" disabled={busy}>{busy ? "Mengirim..." : "Kirim laporan"}</button>
        </form>
      )}
    </details>
  );
}
