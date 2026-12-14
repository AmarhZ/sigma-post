import type { Metadata } from "next";
import QRCode from "qrcode";
import { requireUser } from "@/lib/auth";
import { decryptSecret, otpauthUri } from "@/lib/totp";
import { roleLabel } from "@/lib/permissions";
import { flash } from "@/lib/messages";
import { Flash } from "@/components/Flash";
import { cancelSetup, signOutEverywhere, startTwoFactor, updateProfile } from "../../akun-actions";
import { CodesHost, ConfirmForm, DisableForm, PasswordForm, RegenerateForm } from "./AkunForms";

export const metadata: Metadata = { title: "Akun saya" };

export default async function Akun({ searchParams }: { searchParams: Promise<{ ok?: string; wajib?: string }> }) {
  const sp = await searchParams;
  const user = await requireUser(true);
  const pending = !user.totpEnabled && user.totpSecret;
  let qr = "";
  let secret = "";
  if (pending) {
    secret = decryptSecret(user.totpSecret!);
    qr = await QRCode.toString(otpauthUri(secret, user.email, "Sigma Post"), { type: "svg", margin: 1, width: 192 });
  }
  const f = sp.wajib ? flash({ err: "wajib" }) : flash(sp);
  return (
    <>
      <h1>Akun saya</h1>
      <p className="lede">{user.name}, {user.email}. Peran: {roleLabel(user.role)}.</p>
      <Flash f={f} />

      <section aria-labelledby="profil-h" style={{ marginBottom: 40 }}>
        <h2 id="profil-h" style={{ fontSize: 22, borderTop: "3px solid var(--ink)", paddingTop: 10, marginBottom: 8 }}>Profil penulis</h2>
        <p className="lede" style={{ marginBottom: 12 }}>Tampil di halaman penulis Anda di situs. Email dan peran tidak ikut ditampilkan.</p>
        <form action={updateProfile}>
          <div className="field">
            <label htmlFor="bio">Tentang saya</label>
            <textarea id="bio" name="bio" defaultValue={user.bio} maxLength={300} rows={3} style={{ minHeight: 88 }} />
            <span className="hint">Satu atau dua kalimat, maksimal 300 karakter.</span>
          </div>
          <button className="btn secondary" type="submit">Simpan profil</button>
        </form>
      </section>

      <section aria-labelledby="sandi-h" style={{ marginBottom: 40 }}>
        <h2 id="sandi-h" style={{ fontSize: 22, borderTop: "3px solid var(--ink)", paddingTop: 10, marginBottom: 16 }}>Kata sandi</h2>
        <PasswordForm />
      </section>

      <CodesHost>
      <section aria-labelledby="dua-h" style={{ marginBottom: 40 }}>
        <h2 id="dua-h" style={{ fontSize: 22, borderTop: "3px solid var(--ink)", paddingTop: 10, marginBottom: 8 }}>Verifikasi dua langkah</h2>
        {user.totpEnabled ? (
          <>
            <p className="lede" style={{ marginBottom: 16 }}>Aktif. Setiap masuk, selain kata sandi Anda perlu kode 6 digit dari aplikasi autentikator. Tersisa {user.recoveryCodes.length} kode pemulihan.</p>
            <h3 style={{ fontSize: 18, marginBottom: 4 }}>Kode pemulihan</h3>
            <p className="hint" style={{ marginBottom: 12 }}>Dipakai saat ponsel tidak tersedia. Membuat set baru langsung membatalkan semua kode lama.</p>
            <div style={{ marginBottom: 24 }}><RegenerateForm /></div>
            <h3 style={{ fontSize: 18, marginBottom: 8 }}>Matikan</h3>
            <DisableForm />
          </>
        ) : pending ? (
          <>
            <p className="lede">Langkah 1: pindai kode QR ini dengan aplikasi autentikator (misalnya Google Authenticator, Aegis, atau 2FAS). Langkah 2: masukkan kode 6 digit yang tampil di aplikasi.</p>
            <div style={{ display: "flex", gap: 24, flexWrap: "wrap", alignItems: "start", marginBottom: 20 }}>
              <div role="img" aria-label="Kode QR untuk aplikasi autentikator" style={{ background: "#fff", padding: 8, borderRadius: 8, border: "1px solid var(--line)" }} dangerouslySetInnerHTML={{ __html: qr }} />
              <div>
                <p className="label">Tidak bisa memindai? Masukkan kunci ini secara manual:</p>
                <p style={{ fontFamily: "ui-monospace, monospace", fontSize: 18, wordBreak: "break-all", margin: "6px 0" }}>{secret}</p>
                <p className="hint">Jenis: berbasis waktu, 6 digit, 30 detik.</p>
              </div>
            </div>
            <ConfirmForm />
            <form action={cancelSetup} style={{ marginTop: 12 }}><button className="link-btn" type="submit">Batalkan pengaturan</button></form>
          </>
        ) : (
          <>
            <p className="lede" style={{ marginBottom: 16 }}>Belum aktif. Tambahkan lapisan kedua agar akun tidak bisa dibobol hanya dengan kata sandi yang bocor. Sangat disarankan untuk Editor dan Redaktur.</p>
            <form action={startTwoFactor}><button className="btn" type="submit">Mulai aktifkan</button></form>
          </>
        )}
      </section>
      </CodesHost>

      <section aria-labelledby="perangkat-h">
        <h2 id="perangkat-h" style={{ fontSize: 22, borderTop: "3px solid var(--ink)", paddingTop: 10, marginBottom: 8 }}>Perangkat</h2>
        <p className="lede" style={{ marginBottom: 12 }}>Keluarkan semua perangkat lain, misalnya bila Anda masuk dari komputer umum.</p>
        <form action={signOutEverywhere}><button className="btn secondary" type="submit">Keluar dari perangkat lain</button></form>
      </section>
    </>
  );
}
