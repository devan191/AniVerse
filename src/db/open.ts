import { join, resolve } from "node:path";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema.ts";

export type Database = PgDatabase<PgQueryResultHKT, typeof schema>;

/**
 * The built-in database breaks if two servers write to its folder at once, and
 * nothing in it prevents that. So the first server leaves its process number
 * here, and a second one stops before it can do harm.
 */
async function claim(folder: string) {
  const { readFileSync, writeFileSync } = await import("node:fs");
  const file = join(folder, "server.pid");
  let owner = 0;
  try { owner = Number(readFileSync(file, "utf8")); } catch { /* Nobody has been here. */ }
  if (owner && owner !== process.pid) {
    let running = true;
    try { process.kill(owner, 0); } catch (error) { running = (error as NodeJS.ErrnoException).code === "EPERM"; }
    if (running)
      throw new Error(`Another AniVerse program (process ${owner}) is using the database in ${folder}. Stop it, or start this one with LOCAL_DB=memory. If no other server is running, delete ${file}.`);
  }
  writeFileSync(file, String(process.pid));
}

/**
 * With DATABASE_URL set, talks to that PostgreSQL server (Neon, once deployed).
 * Without it, runs PostgreSQL inside this process, so the project works after
 * "npm install" with nothing else to set up. LOCAL_DB says where that one keeps
 * its data: a folder, .data/ by default, or "memory" to forget it afterwards.
 * A new one starts with the catalogue in data/, unless EMPTY_CATALOGUE is set.
 *
 * Also used by the scripts in pipeline/. The site goes through ./index.ts.
 */
async function open(): Promise<Database> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const [{ drizzle }, { default: postgres }] = await Promise.all([import("drizzle-orm/postgres-js"), import("postgres")]);
    // Neon's pooler shares connections between requests, which rules out prepared statements.
    return drizzle(postgres(url, { prepare: false, max: 5 }), { schema }) as unknown as Database;
  }
  if (process.env.VERCEL) throw new Error("Set DATABASE_URL. The built-in database cannot keep data on Vercel.");
  const [{ drizzle }, { migrate }, { PGlite }, { mkdirSync }, { loadSnapshot }] = await Promise.all([
    import("drizzle-orm/pglite"), import("drizzle-orm/pglite/migrator"), import("@electric-sql/pglite"), import("node:fs"), import("./snapshot.ts"),
  ]);
  // A build reads the catalogue from several processes at once, so it never touches the folder.
  const place = process.env.NEXT_PHASE === "phase-production-build" ? "memory" : process.env.LOCAL_DB || ".data";
  const memory = place === "memory";
  const folder = resolve(/* turbopackIgnore: true */ process.cwd(), place);
  if (!memory) {
    mkdirSync(folder, { recursive: true });
    await claim(folder);
  }
  const local = drizzle(memory ? new PGlite() : new PGlite(join(folder, "postgres")), { schema });
  await migrate(local, { migrationsFolder: join(process.cwd(), "drizzle") });
  const db = local as unknown as Database;
  if (!process.env.EMPTY_CATALOGUE) await loadSnapshot(db);
  return db;
}

// Kept on globalThis because the dev server reloads this file on every edit.
const holder = globalThis as unknown as { aniverseDb?: Promise<Database> };
export const getDb = () =>
  (holder.aniverseDb ??= open().catch((error) => {
    holder.aniverseDb = undefined;
    throw error;
  }));
