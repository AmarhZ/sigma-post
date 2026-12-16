import type { Metadata, Viewport } from "next";
import "./globals.css";

import { SITE, SITE_DESC, SITE_NAME } from "@/lib/site";
import { ErrorReporter } from "@/components/ErrorReporter";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  description: SITE_DESC,
  openGraph: { siteName: SITE_NAME, locale: "id_ID", type: "website" },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

// Menetapkan tema sebelum cat pertama supaya halaman tidak berkedip.
const themeScript = `try{var t=localStorage.getItem("wl-theme");if(!t&&window.matchMedia("(prefers-color-scheme: dark)").matches)t="dark";document.documentElement.dataset.theme=t==="dark"?"dark":"light"}catch(e){document.documentElement.dataset.theme="light"}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <link rel="alternate" type="application/rss+xml" title={SITE_NAME} href="/feed.xml" />
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a className="skip" href="#isi">Lewati ke isi</a>
        {children}
        <ErrorReporter />
      </body>
    </html>
  );
}
