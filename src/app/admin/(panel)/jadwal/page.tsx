import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, eq, gte, inArray, lt } from "drizzle-orm";
import { requirePermission } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { articles } from "@/lib/schema";
import { publishChecklist } from "@/lib/content";
import { flash } from "@/lib/messages";
import { Flash } from "@/components/Flash";
import { cancelSchedule, scheduleArticle } from "../../actions";

export const metadata: Metadata = { title: "Jadwal" };

const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
const DOW = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
const ZONE = "Asia/Jakarta";

function wibParts(d: Date) {
  const p = new Intl.DateTimeFormat("sv-SE", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
  return { ymd: p.slice(0, 10), hm: p.slice(11, 16) };
}

export default async function Jadwal({ searchParams }: { searchParams: Promise<{ bulan?: string; hari?: string; ok?: string; err?: string }> }) {
  const sp = await searchParams;
  await requirePermission("schedule");
  const today = wibParts(new Date()).ymd;
  const bulan = /^\d{4}-\d{2}$/.test(sp.bulan ?? "") ? sp.bulan! : today.slice(0, 7);
  const [y, m] = bulan.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const daysIn = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const offset = (first.getUTCDay() + 6) % 7; // Senin sebagai hari pertama
  const prev = m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;

  const db = await getDb();
  const start = new Date(`${bulan}-01T00:00:00+07:00`);
  const end = new Date(`${next}-01T00:00:00+07:00`);
  const monthRows = await db
    .select({ id: articles.id, title: articles.title, status: articles.status, at: articles.scheduledAt, pub: articles.publishedAt })
    .from(articles)
    .where(and(inArray(articles.status, ["terjadwal", "terbit"]), gte(articles.scheduledAt, start), lt(articles.scheduledAt, end)))
    .orderBy(asc(articles.scheduledAt));
  const byDay = new Map<string, typeof monthRows>();
  for (const r of monthRows) {
    if (!r.at) continue;
    const k = wibParts(r.at).ymd;
    byDay.set(k, [...(byDay.get(k) ?? []), r]);
  }
  const selected = /^\d{4}-\d{2}-\d{2}$/.test(sp.hari ?? "") && sp.hari!.startsWith(bulan) ? sp.hari! : "";
  const dayItems = selected ? (byDay.get(selected) ?? []) : [];
  const candidates = await db
    .select()
    .from(articles)
    .where(inArray(articles.status, ["draf", "review"]))
    .orderBy(asc(articles.title));
  const ready = candidates.filter((c) => publishChecklist(c).every((x) => x.ok));
  const notReady = candidates.length - ready.length;
  const defaultTime = selected && selected >= today ? `${selected}T08:00` : "";

  return (
    <>
      <h1>Jadwal tayang</h1>
      <p className="lede">Waktu dalam WIB. Berita terjadwal terbit otomatis saat waktunya tiba.</p>
      <Flash f={flash(sp)} />
      <div className="editor">
        <section aria-labelledby="bln">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 12 }}>
            <Link className="btn secondary small" href={`/admin/jadwal?bulan=${prev}`}>Bulan sebelumnya</Link>
            <h2 id="bln" style={{ fontSize: 22 }}>{MONTHS[m - 1]} {y}</h2>
            <Link className="btn secondary small" href={`/admin/jadwal?bulan=${next}`}>Bulan berikutnya</Link>
          </div>
          <div className="cal" role="group" aria-label={`Kalender ${MONTHS[m - 1]} ${y}`}>
            {DOW.map((d) => <div key={d} className="dow" aria-hidden="true">{d}</div>)}
            {Array.from({ length: offset }, (_, i) => <div key={`b${i}`} className="blank" aria-hidden="true" />)}
            {Array.from({ length: daysIn }, (_, i) => {
              const day = i + 1;
              const key = `${bulan}-${String(day).padStart(2, "0")}`;
              const n = byDay.get(key)?.length ?? 0;
              return (
                <Link
                  key={key}
                  href={`/admin/jadwal?bulan=${bulan}&hari=${key}`}
                  className={selected === key ? "selected" : undefined}
                  aria-current={key === today ? "date" : undefined}
                  aria-label={`${day} ${MONTHS[m - 1]}${n ? `, ${n} berita` : ""}${key === today ? ", hari ini" : ""}`}
                >
                  <span>{day}</span>
                  {n > 0 && <span className="n" aria-hidden="true">{n}</span>}
                </Link>
              );
            })}
          </div>
        </section>

        <div className="editor-side">
          <section className="panel" aria-labelledby="hr">
            <h2 id="hr" style={{ fontSize: 18, marginBottom: 10 }}>{selected ? `Tanggal ${selected}` : "Pilih tanggal"}</h2>
            {!selected && <p className="hint">Pilih tanggal di kalender untuk melihat dan menambah jadwal.</p>}
            {selected && dayItems.length === 0 && <p className="hint">Tidak ada berita pada hari ini.</p>}
            {dayItems.length >= 3 && <div className="banner warn" role="status">Hari ini sudah padat: {dayItems.length} berita.</div>}
            <ul className="history">
              {dayItems.map((r) => (
                <li key={r.id}>
                  <span><Link href={`/admin/berita/${r.id}`}>{r.title}</Link></span>
                  <span className="meta">{r.at ? wibParts(r.at).hm.replace(":", ".") : ""} WIB, {r.status === "terbit" ? "sudah tayang" : "terjadwal"}</span>
                  {r.status === "terjadwal" && (
                    <form action={cancelSchedule}>
                      <input type="hidden" name="articleId" value={r.id} />
                      <input type="hidden" name="bulan" value={bulan} />
                      <input type="hidden" name="hari" value={selected} />
                      <button className="btn secondary small" type="submit">Batalkan jadwal</button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          </section>

          {selected && (
            <section className="panel" aria-labelledby="tmb">
              <h2 id="tmb" style={{ fontSize: 18, marginBottom: 10 }}>Jadwalkan berita</h2>
              {ready.length === 0 ? (
                <p className="hint">Tidak ada draf atau berita review yang daftar periksanya lengkap.{notReady > 0 ? ` ${notReady} berita belum lengkap.` : ""}</p>
              ) : (
                <form action={scheduleArticle}>
                  <input type="hidden" name="bulan" value={bulan} />
                  <input type="hidden" name="hari" value={selected} />
                  <div className="field">
                    <label htmlFor="articleId">Berita siap tayang</label>
                    <select id="articleId" name="articleId" required>
                      {ready.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="when">Waktu tayang (WIB)</label>
                    <input id="when" name="scheduledAt" type="datetime-local" defaultValue={defaultTime} required />
                  </div>
                  <button className="btn" type="submit">Jadwalkan</button>
                  {notReady > 0 && <p className="hint" style={{ marginTop: 8 }}>{notReady} berita lain belum lengkap dan tidak tampil di daftar.</p>}
                </form>
              )}
            </section>
          )}
        </div>
      </div>
    </>
  );
}
