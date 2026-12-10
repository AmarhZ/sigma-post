import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";

export function SitePage({ current, children }: { current?: string; children: React.ReactNode }) {
  return (
    <>
      <SiteHeader current={current} />
      <main id="isi" tabIndex={-1}>{children}</main>
      <SiteFooter />
    </>
  );
}
