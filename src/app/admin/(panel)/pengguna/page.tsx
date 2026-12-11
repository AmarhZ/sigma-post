import type { Metadata } from "next";
import { asc } from "drizzle-orm";
import { requirePermission } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { users } from "@/lib/schema";
import { PERMISSIONS, ROLES } from "@/lib/permissions";
import { flash } from "@/lib/messages";
import { Flash } from "@/components/Flash";
import { createUser, updateUser } from "../../actions";
import { resetUserTwoFactor } from "../../akun-actions";

export const metadata: Metadata = { title: "Pengguna dan peran" };

export default async function Pengguna({ searchParams }: { searchParams: Promise<{ ok?: string; err?: string }> }) {
  const sp = await searchParams;
  const me = await requirePermission("users");
  const db = await getDb();
  const list = await db.select().from(users).orderBy(asc(users.name));
  return (
    <>
      <h1>Pengguna dan peran</h1>
      <p className="lede">Peran menentukan siapa yang boleh menulis, menerbitkan, dan mengatur situs.</p>
      <Flash f={flash(sp)} />

      <div className="table-wrap" style={{ marginBottom: 32 }}>
        <table>
          <caption className="sr-only">Daftar pengguna</caption>
          <thead><tr><th scope="col">Nama</th><th scope="col">Email</th><th scope="col">Peran dan status</th><th scope="col">Dua langkah</th></tr></thead>
          <tbody>
            {list.map((u) => (
              <tr key={u.id}>
                <td>{u.name}{u.id === me.id && <span className="meta"> (Anda)</span>}</td>
                <td>{u.email}</td>
                <td>
                  {u.id === me.id ? (
                    <span>Peran Anda tidak bisa diubah sendiri.</span>
                  ) : (
                    <form action={updateUser} style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                      <input type="hidden" name="userId" value={u.id} />
                      <label htmlFor={`r${u.id}`} className="sr-only">Peran untuk {u.name}</label>
                      <select id={`r${u.id}`} name="role" defaultValue={u.role} style={{ width: "auto" }}>
                        {ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}
                      </select>
                      <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                        <input id={`a${u.id}`} name="active" type="checkbox" defaultChecked={u.active} style={{ width: 24, height: 24 }} />
                        <label htmlFor={`a${u.id}`}>Aktif</label>
                      </span>
                      <button className="btn secondary small" type="submit">Simpan</button>
                    </form>
                  )}
                </td>
                <td>
                  {u.totpEnabled ? (
                    u.id === me.id ? <span>Aktif</span> : (
                      <form action={resetUserTwoFactor}>
                        <input type="hidden" name="userId" value={u.id} />
                        <span style={{ marginRight: 8 }}>Aktif</span>
                        <button className="btn secondary small" type="submit">Atur ulang</button>
                      </form>
                    )
                  ) : <span className="meta">Belum aktif</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="editor" style={{ marginBottom: 32 }}>
        <section aria-labelledby="mx">
          <h2 id="mx" style={{ fontSize: 22, marginBottom: 12 }}>Hak setiap peran</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th scope="col">Hak</th>{ROLES.map((r) => <th key={r.id} scope="col">{r.label}</th>)}</tr>
              </thead>
              <tbody>
                {PERMISSIONS.map((p) => (
                  <tr key={p.id}>
                    <th scope="row" style={{ background: "none", fontWeight: 500, color: "var(--ink)" }}>{p.label}</th>
                    {ROLES.map((r) => <td key={r.id}>{p.roles.includes(r.id) ? "Ya" : "Tidak"}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="panel" aria-labelledby="nu">
          <h2 id="nu" style={{ fontSize: 18, marginBottom: 12 }}>Tambah pengguna</h2>
          <form action={createUser}>
            <div className="field"><label htmlFor="n-name">Nama</label><input id="n-name" name="name" type="text" required /></div>
            <div className="field"><label htmlFor="n-email">Email</label><input id="n-email" name="email" type="email" required autoComplete="off" /></div>
            <div className="field">
              <label htmlFor="n-role">Peran</label>
              <select id="n-role" name="role" defaultValue="penulis">{ROLES.map((r) => <option key={r.id} value={r.id}>{r.label}</option>)}</select>
            </div>
            <div className="field">
              <label htmlFor="n-pass">Kata sandi awal</label>
              <input id="n-pass" name="password" type="password" minLength={10} required autoComplete="new-password" />
              <span className="hint">Minimal 10 karakter. Sampaikan ke yang bersangkutan lewat saluran aman.</span>
            </div>
            <button className="btn" type="submit">Buat pengguna</button>
          </form>
        </section>
      </div>
    </>
  );
}
