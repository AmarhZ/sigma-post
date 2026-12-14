import { publishDue } from "@/lib/queries";
import { sweepOrphans } from "@/lib/orphans";

export const dynamic = "force-dynamic";

// Vercel Cron mengirim "Authorization: Bearer $CRON_SECRET" bila CRON_SECRET diatur.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Tidak diizinkan", { status: 401 });
  }
  const published = await publishDue();
  // Pembersihan foto yatim tidak boleh menggagalkan penerbitan terjadwal.
  let photos: Awaited<ReturnType<typeof sweepOrphans>> | { error: true } = { error: true };
  try {
    photos = await sweepOrphans();
  } catch (e) {
    console.error("Pembersihan foto yatim gagal", e);
  }
  return Response.json({ published, photos });
}
