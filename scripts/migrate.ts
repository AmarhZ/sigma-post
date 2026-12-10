import { migrate } from "drizzle-orm/node-postgres/migrator";
import { migrate as migrateNeon } from "drizzle-orm/neon-http/migrator";
import { getDb } from "../src/lib/db";

async function main() {
  const url = process.env.DATABASE_URL ?? "";
  const db = await getDb();
  if (/neon\.tech|neon\.build/.test(url)) {
    await migrateNeon(db, { migrationsFolder: "drizzle" });
  } else {
    await migrate(db as never, { migrationsFolder: "drizzle" });
  }
  console.log("Migrasi selesai.");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
