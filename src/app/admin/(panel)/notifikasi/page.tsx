import type { Metadata } from "next";
import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { notifications } from "@/lib/schema";
import { formatDateTime } from "@/lib/format";
import { markAllRead } from "../../actions";

export const metadata: Metadata = { title: "Notifikasi" };

export default async function Notifikasi() {
  const user = await requireUser();
  const db = await getDb();
  const rows = await db.select().from(notifications).where(eq(notifications.userId, user.id)).orderBy(desc(notifications.createdAt)).limit(50);
  const unread = rows.filter((r) => !r.readAt).length;
  return (
    <>
      <h1>Notifikasi</h1>
      <p className="lede">{unread ? `${unread} belum dibaca` : "Semua sudah dibaca"}</p>
      {unread > 0 && (
        <form action={markAllRead} style={{ marginBottom: 16 }}><button className="btn secondary" type="submit">Tandai semua dibaca</button></form>
      )}
      {rows.length === 0 ? (
        <div className="state" role="status">
          <h2>Belum ada notifikasi</h2>
          <p>Notifikasi muncul saat ada yang mengajukan review, menerbitkan berita Anda, atau mengambil alih berita yang Anda buka.</p>
        </div>
      ) : (
        <ul className="history">
          {rows.map((n) => (
            <li key={n.id}>
              <span>{n.readAt ? "" : <strong>Baru. </strong>}{n.href ? <Link href={n.href}>{n.text}</Link> : n.text}</span>
              <span className="meta">{formatDateTime(n.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
