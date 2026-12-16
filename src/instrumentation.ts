/**
 * Next memanggil ini untuk setiap galat yang tidak tertangani di server: halaman, rute API, dan aksi server.
 * Dicatat ke tabel error_log (lib/error-store.ts). Pengalihan dan "tidak ditemukan" bukan galat dan tidak sampai ke sini.
 */
export async function onRequestError(err: unknown, request: { path: string; method: string }) {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { recordError } = await import("@/lib/error-store");
  const e = err instanceof Error ? err : new Error(String(err));
  await recordError({ source: "server", message: e.message, stack: e.stack, path: request.path });
}
