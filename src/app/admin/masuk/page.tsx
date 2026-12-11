import type { Metadata } from "next";
import { readPending } from "@/lib/auth";
import { LoginForm, TwoFactorForm } from "./LoginForm";

export const metadata: Metadata = { title: "Masuk" };

export default async function Masuk() {
  const stepTwo = (await readPending()) !== null;
  return (
    <main id="isi" className="login">
      <h1 style={{ fontSize: 30, marginBottom: 8 }}>{stepTwo ? "Kode verifikasi" : "Masuk ruang redaksi"}</h1>
      <p className="hint" style={{ marginBottom: 24 }}>
        {stepTwo
          ? "Masukkan kode 6 digit dari aplikasi autentikator Anda. Bila ponsel tidak ada, pakai salah satu kode pemulihan."
          : "Akun dibuat oleh Redaktur. Belum punya akun? Minta ke Redaktur Anda."}
      </p>
      {stepTwo ? <TwoFactorForm /> : <LoginForm />}
    </main>
  );
}
