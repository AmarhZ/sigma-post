import { neon } from "@neondatabase/serverless";
import { drizzle, type NeonHttpDatabase } from "drizzle-orm/neon-http";
import * as schema from "./schema";

export type Db = NeonHttpDatabase<typeof schema>;

// Disimpan di globalThis: Next membundel rute dan halaman terpisah, dan tanpa ini
// tiap bundel membuka kumpulan koneksi sendiri.
const g = globalThis as unknown as { __sigmaDb?: Promise<Db> };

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
  g.__sigmaDb ??= connect();
  return g.__sigmaDb;
}
