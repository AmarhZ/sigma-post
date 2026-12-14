import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { articles, categories, users } from "@/lib/schema";
import { SitePage } from "@/components/SitePage";
import { ArticleView } from "@/components/ArticleView";
import { tagsOfArticle } from "@/lib/tag-store";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Pratinjau berita", robots: { index: false, follow: false } };

const LABEL: Record<string, string> = { terbit: "Sudah terbit", review: "Dalam review", terjadwal: "Terjadwal", draf: "Draf" };

export default async function Pratinjau({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  await requireUser();
  const db = await getDb();
  const [row] = await db
    .select({ a: articles, categorySlug: categories.slug, categoryName: categories.name, authorName: users.name })
    .from(articles)
    .leftJoin(categories, eq(articles.categoryId, categories.id))
    .leftJoin(users, eq(articles.authorId, users.id))
    .where(eq(articles.id, id))
    .limit(1);
  if (!row) notFound();

  return (
    <SitePage current={row.categorySlug ?? undefined}>
      <div className="wrap">
        <div className="banner warn" role="status" style={{ marginTop: 16 }}>
          <strong>Pratinjau.</strong> {LABEL[row.a.status] ?? row.a.status}. Ini tampilan berita untuk pembaca, dari isi yang tersimpan terakhir.{" "}
          <Link href={`/admin/berita/${id}`}>Kembali ke editor</Link>
        </div>
        <ArticleView row={row} preview topics={await tagsOfArticle(id)} />
      </div>
    </SitePage>
  );
}
