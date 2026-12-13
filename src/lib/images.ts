import sharp from "sharp";

export const MAX_BYTES = 4 * 1024 * 1024; // batas muatan fungsi Vercel adalah 4,5 MB
export const MIN_WIDTH = 600;
const ALLOWED = new Set(["jpeg", "png", "webp"]);

export type Processed = {
  large: Buffer;
  thumb: Buffer;
  width: number;
  height: number;
};

export class ImageError extends Error {}

/**
 * Memvalidasi isi berkas (bukan sekadar nama atau tipe yang dikirim browser), memutar sesuai orientasi,
 * membuang semua metadata (termasuk lokasi GPS), lalu membuat dua ukuran WebP.
 */
export async function processImage(input: Buffer): Promise<Processed> {
  if (input.length === 0) throw new ImageError("Berkas kosong.");
  if (input.length > MAX_BYTES) throw new ImageError("Ukuran foto maksimal 4 MB.");

  let meta: Awaited<ReturnType<ReturnType<typeof sharp>["metadata"]>>;
  try {
    meta = await sharp(input, { limitInputPixels: 40_000_000 }).metadata();
  } catch {
    throw new ImageError("Berkas bukan gambar yang bisa dibaca. Pakai JPG, PNG, atau WebP.");
  }
  if (!meta.format || !ALLOWED.has(meta.format)) throw new ImageError("Format tidak didukung. Pakai JPG, PNG, atau WebP.");
  if (meta.pages && meta.pages > 1) throw new ImageError("Gambar animasi tidak didukung.");

  const base = () => sharp(input, { limitInputPixels: 40_000_000 }).rotate(); // rotate() menerapkan EXIF lalu membuangnya
  const large = await base().resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
  if (large.info.width < MIN_WIDTH) throw new ImageError(`Foto terlalu kecil. Lebar minimal ${MIN_WIDTH} piksel.`);
  const thumb = await base().resize({ width: 640, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
  return { large: large.data, thumb, width: large.info.width, height: large.info.height };
}
