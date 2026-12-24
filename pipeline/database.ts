/**
 * npm run db:setup      creates or updates the tables, and fills an empty catalogue
 * npm run db:snapshot   saves the catalogue to data/, for new checkouts, tests and builds
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { getDb } from "../src/db/open.ts";
import { loadSnapshot, makeSnapshot, SNAPSHOT } from "../src/db/snapshot.ts";

const command = process.argv[2];
if (command === "setup") {
  if (process.env.DATABASE_URL) {
    const [{ drizzle }, { migrate }, { default: postgres }] = await Promise.all([import("drizzle-orm/postgres-js"), import("drizzle-orm/postgres-js/migrator"), import("postgres")]);
    // Changing tables needs a connection of its own, so this one does not go through the pooler if there is a direct address.
    const client = postgres(process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL, { max: 1, onnotice: () => {} });
    await migrate(drizzle(client), { migrationsFolder: join(process.cwd(), "drizzle") });
    await client.end();
  }
  // Opening the built-in database already does both.
  console.log((await loadSnapshot(await getDb())) ? "The tables are ready and the catalogue is loaded." : "The tables are ready. The catalogue was already there.");
} else if (command === "snapshot") {
  const file = await makeSnapshot(await getDb());
  writeFileSync(SNAPSHOT, file);
  console.log(`Saved ${(file.length / 1e6).toFixed(1)} MB to ${SNAPSHOT}`);
} else {
  console.error("Say what to do: setup or snapshot.");
  process.exit(2);
}
process.exit(0);
