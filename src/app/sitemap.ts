import type { MetadataRoute } from "next";
import { authorsForSitemap, categoriesList, publishDue, publishedForFeeds, topicsForSitemap } from "@/lib/queries";
import { seriesForSitemap } from "@/lib/series-store";
import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await publishDue();
  const [rows, cats, topics, authors, liputan] = await Promise.all([publishedForFeeds(5000), categoriesList(), topicsForSitemap(), authorsForSitemap(), seriesForSitemap()]);
  return [
    { url: `${SITE}/`, changeFrequency: "hourly", priority: 1 },
    { url: `${SITE}/terkini`, changeFrequency: "hourly", priority: 0.8 },
    { url: `${SITE}/koreksi`, changeFrequency: "weekly", priority: 0.3 },
    { url: `${SITE}/liputan`, changeFrequency: "daily", priority: 0.5 },
    ...liputan.map((l) => ({ url: `${SITE}/liputan/${l.slug}`, lastModified: l.lastAt ?? undefined, changeFrequency: "daily" as const, priority: 0.5 })),
    ...cats.map((c) => ({ url: `${SITE}/kategori/${c.slug}`, changeFrequency: "daily" as const, priority: 0.6 })),
    ...topics.map((t) => ({ url: `${SITE}/topik/${t.slug}`, changeFrequency: "daily" as const, priority: 0.5 })),
    ...authors.map((a) => ({ url: `${SITE}/penulis/${a.id}`, changeFrequency: "weekly" as const, priority: 0.4 })),
    ...rows.map((r) => ({ url: `${SITE}/berita/${r.slug}`, lastModified: r.updatedAt, changeFrequency: "weekly" as const, priority: 0.7 })),
  ];
}
