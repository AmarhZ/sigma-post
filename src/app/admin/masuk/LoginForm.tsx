"use client";

import { useActionState } from "react";
import { cancelTwoFactor, login, verifyTwoFactor } from "../actions";

export function LoginForm() {
  const [state, action, pending] = useActionState(login, null);
  return (
    <form action={action}>
      {state?.error && <div className="banner err" role="alert">{state.error}</div>}
      <div className="field">
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="username" required />
      </div>
      <div className="field">
        <label htmlFor="password">Kata sandi</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      <button className="btn" type="submit" disabled={pending}>{pending ? "Memeriksa..." : "Masuk"}</button>
    </form>
  );
}

export function TwoFactorForm() {
  const [state, action, pending] = useActionState(verifyTwoFactor, null);
  return (
    <>
      <form action={action}>
        {state?.error && <div className="banner err" role="alert">{state.error}</div>}
        <div className="field">
          <label htmlFor="kode">Kode 6 digit atau kode pemulihan</label>
          <input id="kode" name="kode" type="text" inputMode="text" autoComplete="one-time-code" autoCapitalize="characters" maxLength={20} required autoFocus />
        </div>
        <button className="btn" type="submit" disabled={pending}>{pending ? "Memeriksa..." : "Verifikasi"}</button>
      </form>
      <form action={cancelTwoFactor} style={{ marginTop: 12 }}>
        <button className="link-btn" type="submit">Kembali ke halaman masuk</button>
      </form>
    </>
  );
}
