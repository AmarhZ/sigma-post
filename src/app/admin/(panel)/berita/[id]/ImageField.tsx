"use client";

import { useRef, useState } from "react";

type Img = { url: string; thumbUrl: string; width: number; height: number };

const MAX = 4 * 1024 * 1024;

/** Memperkecil foto besar dari ponsel di browser sebelum dikirim, supaya muat di batas 4 MB. */
export async function shrink(file: File): Promise<File> {
  if (file.size <= 3.5 * 1024 * 1024) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d")?.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.86));
    return blob ? new File([blob], "foto.jpg", { type: "image/jpeg" }) : file;
  } catch {
    return file;
  }
}

export function ImageField({ initial, disabled }: { initial: Img; disabled?: boolean }) {
  const [img, setImg] = useState<Img>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const input = useRef<HTMLInputElement>(null);

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    if (!picked) return;
    setError("");
    setNote("");
    setBusy(true);
    try {
      const file = await shrink(picked);
      if (file.size > MAX) throw new Error("Ukuran foto maksimal 4 MB, bahkan setelah diperkecil.");
      const body = new FormData();
      body.append("foto", file);
      const res = await fetch("/api/admin/foto", { method: "POST", body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Unggah gagal. Coba lagi.");
      setImg(data as Img);
      setNote("Foto terunggah. Simpan berita agar foto ikut tersimpan.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unggah gagal. Coba lagi.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  function manual(url: string) {
    setImg({ url, thumbUrl: "", width: 0, height: 0 });
  }

  return (
    <div>
      <input type="hidden" name="imageUrl" value={img.url} />
      <input type="hidden" name="imageThumbUrl" value={img.thumbUrl} />
      <input type="hidden" name="imageWidth" value={img.width} />
      <input type="hidden" name="imageHeight" value={img.height} />

      {img.url ? (
        <figure style={{ margin: "0 0 12px" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={img.thumbUrl || img.url} alt="Pratinjau foto utama" style={{ maxWidth: 320, borderRadius: 8, border: "1px solid var(--line)" }} />
          <figcaption className="hint" style={{ marginTop: 4 }}>
            {img.width ? `${img.width} x ${img.height} piksel` : "Foto dari alamat luar (ukuran tidak diketahui)"}
          </figcaption>
        </figure>
      ) : (
        <p className="hint" style={{ marginBottom: 12 }}>Belum ada foto utama.</p>
      )}

      <div className="field">
        <label htmlFor="foto-file">{img.url ? "Ganti foto" : "Unggah foto"}</label>
        <input id="foto-file" ref={input} type="file" accept="image/jpeg,image/png,image/webp" onChange={onPick} disabled={disabled || busy} style={{ minHeight: 44 }} />
        <span className="hint">JPG, PNG, atau WebP, lebar minimal 600 piksel, maksimal 4 MB. Lokasi GPS dan data kamera dihapus otomatis.</span>
      </div>
      <div role="status" aria-live="polite">
        {busy && <p className="meta">Mengunggah dan memproses foto...</p>}
        {note && <p className="meta">{note}</p>}
      </div>
      {error && <div className="banner err" role="alert">{error}</div>}
      {img.url && (
        <button type="button" className="btn secondary small" onClick={() => setImg({ url: "", thumbUrl: "", width: 0, height: 0 })} disabled={disabled}>
          Hapus foto
        </button>
      )}

      <details style={{ marginTop: 16 }}>
        <summary style={{ minHeight: 44, display: "flex", alignItems: "center", fontWeight: 600, fontSize: 14 }}>Pakai alamat foto dari situs lain</summary>
        <div className="field" style={{ marginTop: 8 }}>
          <label htmlFor="foto-url">Alamat foto</label>
          <input id="foto-url" type="url" value={img.thumbUrl ? "" : img.url} onChange={(e) => manual(e.target.value)} placeholder="https://..." disabled={disabled} />
          <span className="hint">Hanya bila Anda berhak memakai foto itu. Foto dari alamat luar tidak diperkecil dan metadatanya tidak dihapus.</span>
        </div>
      </details>
    </div>
  );
}
