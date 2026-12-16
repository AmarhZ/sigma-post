import { isNoise, sanitizeMessage, sanitizeStack } from "@/lib/errors";
import { recordError } from "@/lib/error-store";
import { clientIp, publicLimited } from "@/lib/ratelimit";

export const dynamic = "force-dynamic";

const done = () => new Response(null, { status: 204, headers: { "cache-control": "no-store" } });

/** Laporan galat dari browser pembaca. Selalu menjawab 204 supaya tidak membocorkan apa yang disaring. */
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin || new URL(origin).host !== req.headers.get("host")) return new Response(null, { status: 403 });
  if (Number(req.headers.get("content-length") ?? 0) > 8 * 1024) return new Response(null, { status: 413 });
  let body: Record<string, unknown>;
  try {
    const raw = await req.json();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return done();
    body = raw as Record<string, unknown>;
  } catch {
    return done();
  }
  const message = sanitizeMessage(body.message);
  const stack = sanitizeStack(body.stack);
  if (isNoise(String(body.message ?? ""), String(body.stack ?? ""))) return done();
  const ip = await clientIp();
  if (await publicLimited([{ key: `galat-ip:${ip}`, max: 20 }])) return done();
  await recordError({ source: "browser", message, stack, path: body.path });
  return done();
}
