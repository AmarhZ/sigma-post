import { publishDue } from "@/lib/queries";

export const dynamic = "force-dynamic";

// Vercel Cron mengirim "Authorization: Bearer $CRON_SECRET" bila CRON_SECRET diatur.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Tidak diizinkan", { status: 401 });
  }
  const published = await publishDue();
  return Response.json({ published });
}
