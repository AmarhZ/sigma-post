import type { Metadata, Viewport } from "next";
import "./globals.css";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "Sigma Post", template: "%s | Sigma Post" },
  description: "Berita terkini dari ruang redaksi Sigma Post.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

// Menetapkan tema sebelum cat pertama supaya halaman tidak berkedip.
const themeScript = `try{var t=localStorage.getItem("wl-theme");if(!t&&window.matchMedia("(prefers-color-scheme: dark)").matches)t="dark";document.documentElement.dataset.theme=t==="dark"?"dark":"light"}catch(e){document.documentElement.dataset.theme="light"}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a className="skip" href="#isi">Lewati ke isi</a>
        {children}
      </body>
    </html>
  );
}
