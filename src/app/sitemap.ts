import type { MetadataRoute } from "next";
import { categoriesList, publishDue, publishedForFeeds } from "@/lib/queries";
import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await publishDue();
  const [rows, cats] = await Promise.all([publishedForFeeds(5000), categoriesList()]);
  return [
    { url: `${SITE}/`, changeFrequency: "hourly", priority: 1 },
    { url: `${SITE}/terkini`, changeFrequency: "hourly", priority: 0.8 },
    ...cats.map((c) => ({ url: `${SITE}/kategori/${c.slug}`, changeFrequency: "daily" as const, priority: 0.6 })),
    ...rows.map((r) => ({ url: `${SITE}/berita/${r.slug}`, lastModified: r.updatedAt, changeFrequency: "weekly" as const, priority: 0.7 })),
  ];
}
