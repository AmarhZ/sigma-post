import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { articles, categories, notes, revisions, users } from "@/lib/schema";
import { can, canEditArticle, roleLabel } from "@/lib/permissions";
import { publishChecklist } from "@/lib/content";
import { formatDateTime, toLocalInput } from "@/lib/format";
import { flash } from "@/lib/messages";
import { Flash } from "@/components/Flash";
import { addNote, deleteArticle, restoreRevision, saveArticle, takeOver } from "../../../actions";
import { allTagNames, tagsOfArticle } from "@/lib/tag-store";
import { seriesOptions } from "@/lib/series-store";
import { LockKeeper } from "./LockKeeper";
import { ImageField } from "./ImageField";
import { BodyToolbar } from "./BodyToolbar";
import { AutoSave } from "./AutoSave";

export const metadata: Metadata = { title: "Editor berita" };
const LOCK_MS = 5 * 60 * 1000;
const LABEL: Record<string, string> = { terbit: "Terbit", review: "Review", terjadwal: "Terjadwal", draf: "Draf" };

export default async function Editor({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; err?: string }>;
}) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const sp = await searchParams;
  const user = await requireUser();
  const db = await getDb();
  const [a] = await db.select().from(articles).where(eq(articles.id, id)).limit(1);
  if (!a) notFound();

  const [articleTopics, topicNames, seriesList] = await Promise.all([tagsOfArticle(id), allTagNames(), seriesOptions()]);
  const [cats, revs, noteRows, holder] = await Promise.all([
    db.select().from(categories).orderBy(categories.position),
    db
      .select({ id: revisions.id, title: revisions.title, createdAt: revisions.createdAt, who: users.name })
      .from(revisions)
      .leftJoin(users, eq(revisions.userId, users.id))
      .where(eq(revisions.articleId, id))
      .orderBy(desc(revisions.id))
      .limit(12),
    db
      .select({ id: notes.id, body: notes.body, createdAt: notes.createdAt, who: users.name })
      .from(notes)
      .leftJoin(users, eq(notes.userId, users.id))
      .where(eq(notes.articleId, id))
      .orderBy(desc(notes.id)),
    a.lockedBy ? db.select({ name: users.name }).from(users).where(eq(users.id, a.lockedBy)).limit(1) : Promise.resolve([]),
  ]);

  const live = a.status === "terbit" || a.status === "terjadwal";
  const mayEdit = canEditArticle(user.role, user.id, a.authorId) && (!live || can(user.role, "publish"));
  const lockedByOther = !!a.lockedBy && a.lockedBy !== user.id && !!a.lockedAt && Date.now() - a.lockedAt.getTime() < LOCK_MS;
  const frozen = !mayEdit || lockedByOther;
  const checklist = publishChecklist(a);
  const ready = checklist.every((c) => c.ok);
  const saveAction = saveArticle.bind(null, id);

  return (
    <>
      <p style={{ marginBottom: 8 }}><Link href="/admin">Kembali ke daftar berita</Link></p>
      <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginBottom: 16 }}>
        <h1 style={{ marginBottom: 0 }}>{a.title || "Berita tanpa judul"}</h1>
        <span className={`status ${a.status}`}>{LABEL[a.status] ?? a.status}</span>
      </div>
      <Flash f={flash(sp)} />
      {!mayEdit && !lockedByOther && (
        <div className="banner warn" role="status">
          {live && !can(user.role, "publish")
            ? "Berita ini sudah terbit atau terjadwal. Hanya Editor atau Redaktur yang bisa mengubahnya."
            : "Anda hanya bisa membaca berita ini. Penulis hanya mengedit tulisan sendiri."}
        </div>
      )}
      {lockedByOther && (
        <div className="banner warn" role="alert">
          <strong>{holder[0]?.name ?? "Pengguna lain"} sedang membuka berita ini.</strong> Kolom isian dikunci supaya perubahan tidak saling menimpa. Kunci berakhir otomatis 5 menit setelah dia berhenti.
          {can(user.role, "takeover") && (
            <form action={takeOver.bind(null, id)} style={{ marginTop: 10 }}>
              <button className="btn secondary small" type="submit">Ambil alih</button>
            </form>
          )}
        </div>
      )}
      {!frozen && <LockKeeper id={id} />}

      <div className="editor">
        <form id="editor" action={saveAction}>
          <fieldset disabled={frozen}>
            <div className="field">
              <label htmlFor="title">Judul</label>
              <input id="title" name="title" type="text" defaultValue={a.title} maxLength={200} />
            </div>
            <div className="field">
              <label htmlFor="summary">Ringkasan</label>
              <textarea id="summary" name="summary" defaultValue={a.summary} maxLength={400} rows={3} />
              <span className="hint">Tampil di bawah judul dan di kartu berita. Maksimal 400 karakter.</span>
            </div>
            <div className="field">
              <label htmlFor="body">Isi berita</label>
              <BodyToolbar />
              <textarea id="body" name="body" className="body-input" defaultValue={a.body} />
              <span className="hint">Pisahkan paragraf dengan baris kosong. Awali dengan ## untuk subjudul, &gt; untuk kutipan, atau - untuk daftar. Dalam kalimat: **tebal**, *miring*, [teks](alamat). Tombol Foto menyisipkan foto ke tengah berita.</span>
            </div>

            <h2 style={{ fontSize: 20, margin: "24px 0 12px", borderTop: "3px solid var(--ink)", paddingTop: 10 }}>Foto utama</h2>
            <ImageField
              key={`${a.id}-${a.updatedAt.getTime()}`}
              initial={{ url: a.imageUrl, thumbUrl: a.imageThumbUrl, width: a.imageWidth, height: a.imageHeight }}
              disabled={frozen}
            />
            <div className="field"><label htmlFor="imageAlt">Teks alternatif (untuk pembaca layar)</label><input id="imageAlt" name="imageAlt" type="text" defaultValue={a.imageAlt} /><span className="hint">Jelaskan apa yang terlihat di foto dalam satu kalimat. Wajib bila ada foto.</span></div>
            <div className="field"><label htmlFor="imageCaption">Keterangan foto</label><input id="imageCaption" name="imageCaption" type="text" defaultValue={a.imageCaption} /></div>
            <div className="field"><label htmlFor="imageCredit">Kredit foto</label><input id="imageCredit" name="imageCredit" type="text" defaultValue={a.imageCredit} /></div>

            <h2 style={{ fontSize: 20, margin: "24px 0 12px", borderTop: "3px solid var(--ink)", paddingTop: 10 }}>Pencarian dan koreksi</h2>
            <div className="field">
              <label htmlFor="slug">Alamat berita (slug)</label>
              <input id="slug" name="slug" type="text" defaultValue={a.slug.startsWith("baru-") ? "" : a.slug} placeholder="dibuat dari judul bila kosong" />
              <span className="hint">Tampil sebagai /berita/{a.slug.startsWith("baru-") ? "..." : a.slug}</span>
            </div>
            <div className="field">
              <label htmlFor="metaDescription">Deskripsi untuk mesin pencari</label>
              <textarea id="metaDescription" name="metaDescription" defaultValue={a.metaDescription} maxLength={200} rows={2} style={{ minHeight: 80 }} />
              <span className="hint">Memakai ringkasan bila kosong.</span>
            </div>
            <div className="field">
              <label htmlFor="correctionNote">Catatan koreksi</label>
              <textarea id="correctionNote" name="correctionNote" defaultValue={a.correctionNote} maxLength={600} rows={2} style={{ minHeight: 80 }} />
              <span className="hint">Tampil di bawah artikel bila diisi. Tulis apa yang dikoreksi dan kapan.</span>
            </div>
          </fieldset>
        </form>

        <div className="editor-side">
          <section className="panel" aria-labelledby="pub-h">
            <h2 id="pub-h" style={{ fontSize: 18, marginBottom: 12 }}>Penerbitan</h2>
            <fieldset disabled={frozen}>
              <div className="field">
                <label htmlFor="categoryId">Kategori</label>
                <select id="categoryId" name="categoryId" form="editor" defaultValue={a.categoryId ?? ""}>
                  <option value="">Pilih kategori</option>
                  {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="seriesId">Liputan khusus</label>
                <select id="seriesId" name="seriesId" form="editor" defaultValue={a.seriesId ?? ""}>
                  <option value="">Bukan bagian liputan khusus</option>
                  {seriesList.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="tags">Topik</label>
                <input id="tags" name="tags" form="editor" type="text" list="topik-daftar" defaultValue={articleTopics.map((t) => t.name).join(", ")} maxLength={400} autoComplete="off" />
                <datalist id="topik-daftar">{topicNames.map((n) => <option key={n} value={n} />)}</datalist>
                <span className="hint">Pisahkan dengan koma. Paling banyak 5, misalnya: Pemilu 2029, Anggaran.</span>
              </div>
              <div className="field">
                <label htmlFor="kind">Jenis tulisan</label>
                <select id="kind" name="kind" form="editor" defaultValue={a.kind}>
                  <option value="berita">Berita</option>
                  <option value="opini">Opini</option>
                </select>
              </div>
              {!frozen && (
                <AutoSave
                  id={id}
                  since={a.updatedAt.getTime()}
                  enabled={a.status === "draf" || a.status === "review"}
                  reason="Berita yang sudah terbit atau terjadwal tidak disimpan otomatis. Tekan Simpan."
                />
              )}
              <div className="btn-row" style={{ marginBottom: 16 }}>
                <button className="btn" type="submit" form="editor" name="intent" value="simpan">Simpan</button>
                {a.status === "draf" && (
                  <button className="btn secondary" type="submit" form="editor" name="intent" value="review">Ajukan review</button>
                )}
                {can(user.role, "publish") && a.status !== "terbit" && (
                  <button className="btn" type="submit" form="editor" name="intent" value="terbit" disabled={!ready}>Terbitkan</button>
                )}
                {can(user.role, "publish") && a.status !== "draf" && (
                  <button className="btn secondary" type="submit" form="editor" name="intent" value="draf">Kembalikan ke draf</button>
                )}
              </div>
              {can(user.role, "schedule") && a.status !== "terbit" && (
                <div className="field">
                  <label htmlFor="scheduledAt">Jadwalkan tayang (WIB)</label>
                  <input id="scheduledAt" name="scheduledAt" form="editor" type="datetime-local" defaultValue={toLocalInput(a.scheduledAt)} />
                  <button className="btn secondary" type="submit" form="editor" name="intent" value="jadwal" disabled={!ready}>Jadwalkan</button>
                </div>
              )}
            </fieldset>
            {a.status === "terbit" && <p style={{ marginTop: 8 }}><Link href={`/berita/${a.slug}`}>Lihat di situs</Link></p>}
            {!can(user.role, "publish") && <p className="hint">Penulis mengajukan review. Editor atau Redaktur yang menerbitkan.</p>}
          </section>

          <section className="panel" aria-labelledby="cek-h">
            <h2 id="cek-h" style={{ fontSize: 18, marginBottom: 10 }}>Daftar periksa terbit</h2>
            <ul className="checks">
              {checklist.map((c) => (
                <li key={c.id}><span className="tag">{c.ok ? "Lengkap" : "Belum"}</span><span>{c.label}</span></li>
              ))}
            </ul>
            <p className="hint" style={{ marginTop: 8 }}>Daftar ini dihitung dari isi yang sudah tersimpan. Simpan dulu setelah mengubah isian.</p>
          </section>

          <section className="panel" aria-labelledby="cat-h">
            <h2 id="cat-h" style={{ fontSize: 18, marginBottom: 10 }}>Catatan internal</h2>
            <p className="hint" style={{ marginBottom: 10 }}>Hanya terlihat oleh redaksi.</p>
            <form action={addNote.bind(null, id)}>
              <div className="field">
                <label htmlFor="note">Catatan baru</label>
                <textarea id="note" name="note" rows={3} maxLength={1000} style={{ minHeight: 80 }} />
              </div>
              <button className="btn secondary small" type="submit">Tambah catatan</button>
            </form>
            {noteRows.length === 0 ? (
              <p className="hint" style={{ marginTop: 12 }}>Belum ada catatan.</p>
            ) : (
              <ul className="history" style={{ marginTop: 12 }}>
                {noteRows.map((n) => (
                  <li key={n.id}><span style={{ whiteSpace: "pre-wrap" }}>{n.body}</span><span className="meta">{n.who ?? "Pengguna dihapus"}, {formatDateTime(n.createdAt)}</span></li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel" aria-labelledby="rev-h">
            <h2 id="rev-h" style={{ fontSize: 18, marginBottom: 10 }}>Riwayat revisi</h2>
            {revs.length === 0 ? (
              <p className="hint">Revisi pertama dibuat saat Anda menyimpan.</p>
            ) : (
              <ul className="history">
                {revs.map((r, i) => (
                  <li key={r.id}>
                    <span><strong>{r.title || "Tanpa judul"}</strong></span>
                    <span className="meta">{r.who ?? "Pengguna dihapus"}, {formatDateTime(r.createdAt)}{i === 0 ? " (terbaru)" : ""}</span>
                    {i > 0 && !frozen && (
                      <form action={restoreRevision.bind(null, id, r.id)}>
                        <button className="btn secondary small" type="submit">Pulihkan versi ini</button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {can(user.role, "delete") && (
            <section className="panel" aria-labelledby="del-h">
              <h2 id="del-h" style={{ fontSize: 18, marginBottom: 8 }}>Hapus berita</h2>
              <p className="hint" style={{ marginBottom: 10 }}>Menghapus berita beserta revisi dan catatannya. Tidak bisa dibatalkan.</p>
              <form action={deleteArticle.bind(null, id)}>
                <div className="field" style={{ gridTemplateColumns: "auto 1fr", alignItems: "center", gap: 8 }}>
                  <input id="confirm-del" name="confirm" type="checkbox" required style={{ width: 24, height: 24 }} />
                  <label htmlFor="confirm-del">Saya mengerti berita ini akan hilang</label>
                </div>
                <button className="btn danger small" type="submit">Hapus berita ini</button>
              </form>
            </section>
          )}
          <p className="hint">Peran Anda: {roleLabel(user.role)}</p>
        </div>
      </div>
    </>
  );
}
