"use client";

import { useRouter } from "next/navigation";
import { createContext, useActionState, useContext, useState } from "react";
import { changePassword, confirmTwoFactor, disableTwoFactor, regenerateRecovery, type FormState } from "../../akun-actions";

function Result({ s }: { s: FormState }) {
  if (!s) return null;
  if (s.error) return <div className="banner err" role="alert">{s.error}</div>;
  if (s.ok) return <div className="banner ok" role="status">{s.ok}</div>;
  return null;
}

export function RecoveryCodes({ codes }: { codes: string[] }) {
  const [copied, setCopied] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(codes.join("\n"));
      setCopied("Kode disalin.");
    } catch {
      setCopied("Tidak bisa menyalin otomatis. Catat kode secara manual.");
    }
  }
  return (
    <div className="panel" role="group" aria-labelledby="rc-h">
      <h3 id="rc-h" style={{ fontSize: 18, marginBottom: 6 }}>Kode pemulihan</h3>
      <p className="hint" style={{ marginBottom: 12 }}>
        Simpan sekarang di tempat aman. Kode ini tidak akan ditampilkan lagi. Tiap kode hanya bisa dipakai satu kali, saat ponsel Anda tidak tersedia.
      </p>
      <ul style={{ listStyle: "none", padding: 0, margin: "0 0 12px", display: "grid", gap: 4, fontFamily: "ui-monospace, monospace", fontSize: 16 }}>
        {codes.map((c) => <li key={c}>{c}</li>)}
      </ul>
      <button type="button" className="btn secondary small" onClick={copy}>Salin semua kode</button>
      <span role="status" className="meta" style={{ marginLeft: 8 }}>{copied}</span>
    </div>
  );
}

export function PasswordForm() {
  const [s, action, pending] = useActionState(changePassword, null);
  return (
    <form action={action} style={{ maxWidth: 420 }}>
      <Result s={s} />
      <div className="field"><label htmlFor="pw-cur">Kata sandi saat ini</label><input id="pw-cur" name="current" type="password" autoComplete="current-password" required /></div>
      <div className="field">
        <label htmlFor="pw-new">Kata sandi baru</label>
        <input id="pw-new" name="next" type="password" autoComplete="new-password" minLength={10} required />
        <span className="hint">Minimal 10 karakter.</span>
      </div>
      <div className="field"><label htmlFor="pw-again">Ulangi kata sandi baru</label><input id="pw-again" name="again" type="password" autoComplete="new-password" minLength={10} required /></div>
      <button className="btn" type="submit" disabled={pending}>{pending ? "Menyimpan..." : "Ganti kata sandi"}</button>
    </form>
  );
}

const CodesContext = createContext<(c: string[] | null) => void>(() => {});

/**
 * Menahan kode pemulihan yang baru dibuat. Setelah aktivasi, halaman dirender ulang ke keadaan "aktif"
 * dan formulir aktivasi hilang, jadi kode harus disimpan di komponen induk yang tetap terpasang.
 */
export function CodesHost({ children }: { children: React.ReactNode }) {
  const [codes, setCodes] = useState<string[] | null>(null);
  return (
    <CodesContext.Provider value={setCodes}>
      {codes && (
        <div style={{ marginBottom: 24 }}>
          <div className="banner ok" role="status">Verifikasi dua langkah aktif.</div>
          <RecoveryCodes codes={codes} />
          <button type="button" className="btn" style={{ marginTop: 12 }} onClick={() => setCodes(null)}>Selesai, saya sudah menyimpan kode</button>
        </div>
      )}
      {children}
    </CodesContext.Provider>
  );
}

export function ConfirmForm() {
  const setCodes = useContext(CodesContext);
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    const r = await confirmTwoFactor(null, data);
    if (r?.codes) {
      setCodes(r.codes);
      router.refresh(); // halaman berpindah ke keadaan "aktif"; kode tetap tampil lewat CodesHost
    } else {
      setError(r?.error ?? "Gagal mengaktifkan. Coba lagi.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} style={{ maxWidth: 320 }}>
      {error && <div className="banner err" role="alert">{error}</div>}
      <div className="field">
        <label htmlFor="kode">Kode 6 digit dari aplikasi</label>
        <input id="kode" name="kode" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} required />
      </div>
      <button className="btn" type="submit" disabled={busy}>{busy ? "Memeriksa..." : "Aktifkan"}</button>
    </form>
  );
}

export function RegenerateForm() {
  const [s, action, pending] = useActionState(regenerateRecovery, null);
  return (
    <form action={action} style={{ maxWidth: 420 }}>
      <Result s={s} />
      {s?.codes && <RecoveryCodes codes={s.codes} />}
      <div className="field"><label htmlFor="rg-cur">Kata sandi saat ini</label><input id="rg-cur" name="current" type="password" autoComplete="current-password" required /></div>
      <button className="btn secondary" type="submit" disabled={pending}>{pending ? "Membuat..." : "Buat kode pemulihan baru"}</button>
    </form>
  );
}

export function DisableForm() {
  const [s, action, pending] = useActionState(disableTwoFactor, null);
  return (
    <form action={action} style={{ maxWidth: 420 }}>
      <Result s={s} />
      <div className="field"><label htmlFor="ds-cur">Kata sandi saat ini</label><input id="ds-cur" name="current" type="password" autoComplete="current-password" required /></div>
      <div className="field"><label htmlFor="ds-kode">Kode 6 digit dari aplikasi</label><input id="ds-kode" name="kode" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required /></div>
      <button className="btn danger" type="submit" disabled={pending}>{pending ? "Memeriksa..." : "Matikan verifikasi dua langkah"}</button>
    </form>
  );
}
