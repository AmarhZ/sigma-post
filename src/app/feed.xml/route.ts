import { publishDue, publishedForFeeds } from "@/lib/queries";
import { SITE, SITE_DESC, SITE_NAME, xmlEscape } from "@/lib/site";

export const dynamic = "force-dynamic";

export async function GET() {
  await publishDue();
  const rows = await publishedForFeeds(30);
  const items = rows
    .map((r) => {
      const link = `${SITE}/berita/${r.slug}`;
      return `    <item>
      <title>${xmlEscape(r.title)}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      <pubDate>${(r.publishedAt ?? r.updatedAt).toUTCString()}</pubDate>${r.categoryName ? `\n      <category>${xmlEscape(r.categoryName)}</category>` : ""}
      <description>${xmlEscape(r.summary)}</description>
    </item>`;
    })
    .join("\n");
  const last = rows[0]?.publishedAt ?? new Date(0);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${SITE_NAME}</title>
    <link>${SITE}/</link>
    <description>${xmlEscape(SITE_DESC)}</description>
    <language>id</language>
    <lastBuildDate>${last.toUTCString()}</lastBuildDate>
    <atom:link href="${SITE}/feed.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;
  return new Response(xml, {
    headers: { "content-type": "application/rss+xml; charset=utf-8", "cache-control": "public, s-maxage=300, stale-while-revalidate=600" },
  });
}
