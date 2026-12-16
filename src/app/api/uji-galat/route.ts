export const dynamic = "force-dynamic";

/** Hanya untuk pengujian otomatis (E2E_FAULT=1): sengaja gagal untuk memeriksa pencatatan galat. Di luar itu, tidak ada. */
export async function GET() {
  if (process.env.E2E_FAULT !== "1") return new Response("Tidak ditemukan", { status: 404 });
  throw new Error("Galat uji kesengajaan nomor 4821 untuk user@contoh.id params: ('rahasia')");
}
