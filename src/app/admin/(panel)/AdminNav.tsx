"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Item = { href: string; label: string; exact?: boolean; badge?: number; badgeLabel?: string };

export function AdminNav({ items }: { items: Item[] }) {
  const path = usePathname();
  return (
    <nav aria-label="Ruang redaksi" style={{ margin: "12px 0" }}>
      <ul>
        {items.map((i) => {
          const current = i.exact ? path === i.href || path.startsWith("/admin/berita") : path.startsWith(i.href);
          return (
            <li key={i.href}>
              <Link href={i.href} aria-current={current ? "page" : undefined}>
                {i.label}
                {!!i.badge && <span className="count" aria-label={`${i.badge} ${i.badgeLabel ?? "belum dibaca"}`}>{i.badge}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
