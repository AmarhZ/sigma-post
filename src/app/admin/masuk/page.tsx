import type { Metadata } from "next";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Masuk" };

export default function Masuk() {
  return (
    <main id="isi" className="login">
      <h1 style={{ fontSize: 30, marginBottom: 8 }}>Masuk ruang redaksi</h1>
      <p className="hint" style={{ marginBottom: 24 }}>Akun dibuat oleh Redaktur. Belum punya akun? Minta ke Redaktur Anda.</p>
      <LoginForm />
    </main>
  );
}
