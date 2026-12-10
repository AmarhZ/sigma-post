import Link from "next/link";
import { categoriesList } from "@/lib/queries";
import { formatToday } from "@/lib/format";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

export async function SiteHeader({ current }: { current?: string }) {
  const cats = await categoriesList();
  const items = [
    { href: "/", label: "Beranda", id: "beranda" },
    { href: "/terkini", label: "Terkini", id: "terkini" },
    ...cats.map((c) => ({ href: `/kategori/${c.slug}`, label: c.name, id: c.slug })),
  ];
  return (
    <header>
      <div className="topbar">
        <div className="wrap">
          <span>{formatToday()}</span>
          <span className="actions">
            <ThemeToggle />
            <Link className="link-btn" href="/admin">Ruang redaksi</Link>
          </span>
        </div>
      </div>
      <div className="masthead">
        <div className="wrap">
          <Link href="/" className="brand">
            <Logo />
            <span>
              <span className="brand-name">Sigma Post</span>
              <span className="brand-note">Logo sementara</span>
            </span>
          </Link>
          <form className="search-form" role="search" action="/cari">
            <label htmlFor="q-head" className="sr-only">Cari berita</label>
            <input id="q-head" type="search" name="q" placeholder="Cari berita" autoComplete="off" />
            <button className="btn" type="submit">Cari</button>
          </form>
        </div>
      </div>
      <nav className="nav" aria-label="Kategori">
        <div className="wrap">
          <ul>
            {items.map((i) => (
              <li key={i.id}>
                <Link href={i.href} aria-current={current === i.id ? "page" : undefined}>{i.label}</Link>
              </li>
            ))}
          </ul>
        </div>
      </nav>
    </header>
  );
}
