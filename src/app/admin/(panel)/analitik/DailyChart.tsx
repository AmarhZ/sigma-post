"use client";

import { useEffect, useRef, useState } from "react";
import { niceMax } from "@/lib/analytics";

type Day = { day: string; views: number };

const H = 240;
const M = { top: 12, right: 8, bottom: 28, left: 40 };
const nf = new Intl.NumberFormat("id-ID");

const at = (day: string) => new Date(`${day}T12:00:00+07:00`);
const shortDay = (day: string) => new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "Asia/Jakarta" }).format(at(day));
const longDay = (day: string) => new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(at(day));

/** Batang dengan ujung atas membulat 4px dan dasar rata di garis dasar. */
function barPath(x: number, y: number, w: number, h: number): string {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h} L${x},${y + r} Q${x},${y} ${x + r},${y} L${x + w - r},${y} Q${x + w},${y} ${x + w},${y + r} L${x + w},${y + h} Z`;
}

/** Grafik batang kunjungan per hari: tooltip saat disorot, dan panah kiri kanan bila grafik difokus dengan papan ketik. */
export function DailyChart({ days }: { days: Day[] }) {
  const [active, setActive] = useState<number | null>(null);
  // Lebar diukur dari tempatnya, supaya huruf sumbu tetap 12px di layar sempit (bukan ikut mengecil bersama gambar).
  const [W, setW] = useState(720);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const set = () => setW(Math.max(280, Math.round(el.clientWidth)));
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const max = niceMax(Math.max(...days.map((d) => d.views), 0));
  const iw = W - M.left - M.right;
  const ih = H - M.top - M.bottom;
  const band = iw / days.length;
  const bw = Math.min(Math.max(band * 0.62, 2), 22);
  const y = (v: number) => M.top + ih - (v / max) * ih;
  const ticks = [0, max / 2, max];
  const labelAt = new Set([0, Math.floor((days.length - 1) / 2), days.length - 1]);
  const sel = active !== null ? days[active] : null;

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "ArrowLeft") setActive((a) => Math.max(0, (a ?? days.length) - 1));
    else if (e.key === "ArrowRight") setActive((a) => Math.min(days.length - 1, (a ?? -1) + 1));
    else if (e.key === "Escape") setActive(null);
    else return;
    e.preventDefault();
  }

  const left = active !== null ? ((M.left + band * active + band / 2) / W) * 100 : 0;

  return (
    <div className="chart-wrap" ref={box}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="chart"
        role="group"
        aria-label={`Grafik batang kunjungan per hari, ${days.length} hari terakhir. Gunakan panah kiri dan kanan untuk membaca tiap hari.`}
        tabIndex={0}
        onKeyDown={onKey}
        onBlur={() => setActive(null)}
        onMouseLeave={() => setActive(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} className={t === 0 ? "chart-axis" : "chart-grid"} />
            <text x={M.left - 8} y={y(t)} textAnchor="end" dominantBaseline="middle" className="chart-tick">{nf.format(t)}</text>
          </g>
        ))}
        {days.map((d, i) => {
          const h = d.views > 0 ? Math.max((d.views / max) * ih, 2) : 0;
          const x = M.left + band * i + (band - bw) / 2;
          return (
            <g key={d.day}>
              {h > 0 && <path d={barPath(x, M.top + ih - h, bw, h)} className={i === active ? "chart-bar on" : "chart-bar"} />}
              {labelAt.has(i) && (
                <text x={M.left + band * i + band / 2} y={H - 8} textAnchor={i === 0 ? "start" : i === days.length - 1 ? "end" : "middle"} className="chart-tick">{shortDay(d.day)}</text>
              )}
              <rect
                x={M.left + band * i}
                y={M.top}
                width={band}
                height={ih}
                fill="transparent"
                onMouseEnter={() => setActive(i)}
                onPointerDown={() => setActive(i)}
              />
            </g>
          );
        })}
      </svg>
      <div className="chart-tip" role="status" aria-live="polite" style={sel ? { left: `${Math.min(Math.max(left, 14), 86)}%` } : { display: "none" }}>
        {sel && (
          <>
            <strong>{nf.format(sel.views)} kunjungan</strong>
            <span>{longDay(sel.day)}</span>
          </>
        )}
      </div>
    </div>
  );
}
