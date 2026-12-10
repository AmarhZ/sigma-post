import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { unreadCount } from "@/lib/admin-data";
import { can, roleLabel } from "@/lib/permissions";
import { logout } from "../actions";
import { AdminNav } from "./AdminNav";
import { ThemeToggle } from "@/components/ThemeToggle";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const unread = await unreadCount(user.id);
  const items = [
    { href: "/admin", label: "Berita", exact: true },
    { href: "/admin/jadwal", label: "Jadwal", hide: !can(user.role, "schedule") },
    { href: "/admin/beranda", label: "Atur beranda", hide: !can(user.role, "homepage") },
    { href: "/admin/pengguna", label: "Pengguna dan peran", hide: !can(user.role, "users") },
    { href: "/admin/notifikasi", label: "Notifikasi", badge: unread },
  ].filter((i) => !i.hide);
  return (
    <div className="admin">
      <aside className="admin-side">
        <Link href="/" className="brand-name" style={{ color: "var(--ink)", textDecoration: "none", display: "inline-block", minHeight: 44 }}>Sigma Post</Link>
        <AdminNav items={items} />
        <p className="who">{user.name}<br />{roleLabel(user.role)}</p>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          <ThemeToggle />
          <form action={logout}><button className="link-btn" type="submit">Keluar</button></form>
        </div>
      </aside>
      <div id="isi" tabIndex={-1} className="admin-main">{children}</div>
    </div>
  );
}
