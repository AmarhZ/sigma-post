import { neon } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "./schema";

export type Db = NeonHttpDatabase<typeof schema>;

let pending: Promise<Db> | undefined;

async function connect(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL belum diisi. Salin .env.example ke .env.local.");

  // Neon memakai driver HTTP. Postgres biasa (pengembangan lokal) memakai pg.
  if (/neon\.tech|neon\.build/.test(url)) {
    return drizzle(neon(url), { schema });
  }
  const { Pool } = await import("pg");
  const { drizzle: pgDrizzle } = await import("drizzle-orm/node-postgres");
  return pgDrizzle(new Pool({ connectionString: url, max: Number(process.env.DB_POOL_MAX ?? 5) }), { schema }) as unknown as Db;
}

export function getDb(): Promise<Db> {
  pending ??= connect();
  return pending;
}
