import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { put } from "@vercel/blob";

export const LOCAL_DIR = path.join(process.cwd(), ".uploads");

export class StorageUnavailable extends Error {}

/**
 * Produksi memakai Vercel Blob (token BLOB_READ_WRITE_TOKEN diisi Vercel saat Blob dihubungkan ke project).
 * Di luar produksi, bila token tidak ada, berkas ditulis ke folder .uploads dan disajikan oleh /uploads/[nama].
 */
export async function saveImage(buf: Buffer, label: string, id: string): Promise<string> {
  const name = `${label}-${id}.webp`;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(`foto/${name}`, buf, { access: "public", contentType: "image/webp", addRandomSuffix: false });
    return blob.url;
  }
  if (process.env.NODE_ENV === "production" && process.env.UPLOAD_LOCAL !== "1") {
    throw new StorageUnavailable("Penyimpanan foto belum dihubungkan. Hubungkan Vercel Blob ke project ini.");
  }
  await mkdir(LOCAL_DIR, { recursive: true });
  await writeFile(path.join(LOCAL_DIR, name), buf);
  return `/uploads/${name}`;
}

/** Pengenal bersama untuk pasangan foto besar dan kecil. Memuat ukuran foto besar (lihat lib/body-images.ts). */
export function newImageId(width: number, height: number): string {
  return `${width}x${height}-${Date.now().toString(36)}-${randomBytes(4).toString("hex")}`;
}

export function storageReady(): boolean {
  return !!process.env.BLOB_READ_WRITE_TOKEN || process.env.NODE_ENV !== "production" || process.env.UPLOAD_LOCAL === "1";
}
