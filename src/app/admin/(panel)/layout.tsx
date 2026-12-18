import Link from "next/link";
import { needsTwoFactorSetup, requireUser } from "@/lib/auth";
import { unreadCount } from "@/lib/admin-data";
import { newReportCount } from "@/lib/report-store";
import { recentErrorBadge } from "@/lib/error-store";
import { can, roleLabel } from "@/lib/permissions";
import { logout } from "../actions";
import { AdminNav } from "./AdminNav";
import { AdminSearchBox } from "./AdminSearchBox";
import { ThemeToggle } from "@/components/ThemeToggle";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser(true);
  const [unread, newReports, newErrors] = await Promise.all([
    unreadCount(user.id),
    can(user.role, "reports") ? newReportCount() : Promise.resolve(0),
    can(user.role, "status") ? recentErrorBadge() : Promise.resolve(0),
  ]);
  const items = [
    { href: "/admin", label: "Berita", exact: true },
    { href: "/admin/jadwal", label: "Jadwal", hide: !can(user.role, "schedule") },
    { href: "/admin/liputan", label: "Liputan khusus", hide: !can(user.role, "series") },
    { href: "/admin/analitik", label: "Analitik", hide: !can(user.role, "analytics") },
    { href: "/admin/laporan", label: "Laporan pembaca", badge: newReports, badgeLabel: "laporan baru", hide: !can(user.role, "reports") },
    { href: "/admin/beranda", label: "Atur beranda", hide: !can(user.role, "homepage") },
    { href: "/admin/pengguna", label: "Pengguna dan peran", hide: !can(user.role, "users") },
    { href: "/admin/cadangan", label: "Cadangan", hide: !can(user.role, "backup") },
    { href: "/admin/status", label: "Status", badge: newErrors, badgeLabel: "galat baru", hide: !can(user.role, "status") },
    { href: "/admin/audit", label: "Log audit", hide: !can(user.role, "audit") },
    { href: "/admin/notifikasi", label: "Notifikasi", badge: unread },
    { href: "/admin/akun", label: "Akun saya" },
  ].filter((i) => !i.hide);
  return (
    <div className="admin">
      <aside className="admin-side">
        <Link href="/" className="brand-name" style={{ color: "var(--ink)", textDecoration: "none", display: "inline-block", minHeight: 44 }}>Sigma Post</Link>
        <AdminSearchBox />
        <AdminNav items={items} />
        <p className="who">{user.name}<br />{roleLabel(user.role)}</p>
        <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
          <ThemeToggle />
          <form action={logout}><button className="link-btn" type="submit">Keluar</button></form>
        </div>
      </aside>
      <div id="isi" tabIndex={-1} className="admin-main">
        {!user.totpEnabled && user.role !== "penulis" && (
          <div className="banner warn" role="status">
            {needsTwoFactorSetup(user) ? "Wajib: " : "Saran: "}
            akun {roleLabel(user.role)} sebaiknya memakai verifikasi dua langkah. <Link href="/admin/akun">Aktifkan di Akun saya</Link>.
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
